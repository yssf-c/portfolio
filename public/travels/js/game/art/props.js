// ═══════════════════════════════════════════════
// ART · PROPS — Owner C (scenery). Contract: contracts.md §C.
//
// registerObject(O.CODE, ArtSpec)  — benches, lamps, fences, signs, hoop,
//   fire, crates, furniture, scoreboard… (ArtSpec: see plants.js header).
// registerCue(id, ArtSpec)         — gameplay cues drawn above the lighting:
//   'prompt' (talk bubble), 'prompt_photo', 'duel' (challenge ticket corners),
//   'duel_done' (check), 'item' (luggage tag pickup), 'capsule_visited',
//   'capsule_planned', 'marker' (tap target), 'photo_spot', 'sign', 'emote:*'.
//   Pivot = the point it stands on (ground for item / sign / capsule; for a
//   badge, the point above the head it hangs from).
// Light sources (lamps, fires, windows) are declared in light.js; here you
// only paint the object and, for night, its emissive mask (glass, flame).
// Special anchors:
//   O.SCOREBOARD → return { anchors: { boardOrigin: [xA, yA] } } from draw(),
//     pivot-relative: the point matching the legacy 48 px sprite's top-left.
//     The live board (scores, clock, hourglass) is drawn by the renderer from
//     there with the legacy offsets ×4 A until a new board face is supplied.
//   O.FRIDGE / O.FRIDGE_BARE: one body; the magnets are an overlay from
//     setFridgeDoor({ owned, extra, stolen }) drawn by O.FRIDGE's live layer.
//
// ── Prop convention (Owner C) ──
// * Author every prop with its root at the pivot: `ctx.translate(pivot)` first,
//   then draw with y negative upwards, x centred. The pivot is the middle of
//   the front foot line, so the contact oval and the cast silhouette (both from
//   the renderer) attach where the prop meets the floor.
// * Fixed elevated front view: a box is its front face, its top plane straight
//   above it (depth ≈ 0.35–0.45 × width) and a slim darker right return. Round
//   tops are ellipses with height 40 % of width. Verticals stay vertical.
// * Each prop: silhouette, thickness, one joint, one evidence of use (a worn
//   corner, a chipped post, a dented cushion). Materials from §2 (MAT below).
// * Light from the upper left: rimFill() for the 2 A shadow-side edge, formGrad()
//   / cylGrad() for modelling. No glints, no white specular dots, no halos.
// * Anything lit at night gets an `emissive` that repaints only the glowing
//   part (glass, flame, bulb) in the same box.
// ═══════════════════════════════════════════════

import { O } from '../tiles.js';
import { registerObject, registerCue, bake } from './core.js';
import { rng, mix, rgba, edgeOf, rimFill, formGrad, cylGrad, leafPair, INK, OCC, conifer, CONIFER } from './plants.js';

export const MAT = {
  limestone: ['#FFF0CE', '#DFBD91', '#A47F70'],
  timber: ['#FFD28C', '#BC7546', '#754039'],
  glass: ['#D7FAFA', '#70B5C9', '#345776'],
  metal: ['#F0FAF5', '#82A5B0', '#344F68'],
  steel: ['#9FB6C2', '#4F6A80', '#26384C'],
  brass: ['#F6DC8E', '#FFCE58', '#B76B2B'],
  fabric: ['#FF9781', '#EF5244', '#A73743'],
  terracotta: ['#F7A77E', '#D0663F', '#8E3B36'],
  enamel: ['#FFFDF6', '#EEEAE0', '#C9C3B6'],
  driftwood: ['#F2E6D2', '#C9B59A', '#86776A'],
  stone: ['#D9DCD6', '#A3A7A6', '#646C74'],
};

/** Box in the elevated front view: top plane above the front, slim right return. */
export function box(ctx, x, y, w, h, d, [lt, md, sh], { ret = 6, radius = 2, topCol = null } = {}) {
  // right return (shade)
  ctx.fillStyle = sh;
  ctx.beginPath(); ctx.moveTo(x + w, y - h - d + 2); ctx.lineTo(x + w + ret, y - h - d + 2 + ret * 0.6); ctx.lineTo(x + w + ret, y - ret * 0.4); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  // front face (middle, lit from upper left)
  const fg = ctx.createLinearGradient(x, y - h, x + w * 0.6, y);
  fg.addColorStop(0, mix(md, lt, 0.25)); fg.addColorStop(1, mix(md, sh, 0.25));
  ctx.fillStyle = fg;
  rr(ctx, x, y - h, w, h, radius); ctx.fill();
  // top plane (lit, sky fill)
  ctx.fillStyle = topCol || lt;
  rr(ctx, x, y - h - d, w, d + 1, radius); ctx.fill();
  ctx.fillStyle = 'rgba(203,233,255,0.12)'; ctx.fillRect(x + 2, y - h - d + 1, w - 4, d * 0.4);
  // edge where top meets front, recessed seam on the far side
  ctx.fillStyle = rgba(sh, 0.5); ctx.fillRect(x, y - h, w, 1.5);
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

const T = (ctx, a, px, py) => ctx.translate(px, py);

// ── street lamp (§4: 25×93, flared 15 foot, 5 post, 19×21 tapered glass, two ribs, peaked cap) ──
const [ML, MM, MD] = ['#82A5B0', '#4F6A80', '#344F68'];
function lampGlass(c) { c.beginPath(); c.moveTo(-9.5, -83); c.lineTo(9.5, -83); c.lineTo(7, -62); c.lineTo(-7, -62); c.closePath(); }

registerObject(O.LAMP, {
  size: [32, 100], pivot: [16, 97],
  shadow: { contact: [9, 3], cast: true },
  draw(ctx) {
    T(ctx, 0, 16, 97);
    // flared foot, cylinder lit
    rimFill(ctx, (c) => { c.beginPath(); c.moveTo(-7.5, 0); c.quadraticCurveTo(-3, -5, -2.5, -13); c.lineTo(2.5, -13); c.quadraticCurveTo(3, -5, 7.5, 0); c.closePath(); }, cylGrad(ctx, -7.5, 7.5, [ML, MM, MD]), edgeOf(MD), 0.8, 0.6);
    ctx.fillStyle = cylGrad(ctx, -4, 4, [ML, MM, MD]); ctx.fillRect(-4, -6, 8, 3); // collar ring
    // post 5 A
    ctx.fillStyle = cylGrad(ctx, -2.5, 2.5, [ML, MM, MD]); ctx.fillRect(-2.5, -60, 5, 48);
    // scuffed paint near the foot (evidence of use)
    ctx.fillStyle = rgba('#B7C9CF', 0.7); ctx.fillRect(-1.8, -22, 1.4, 3); ctx.fillRect(0.6, -17, 1.2, 2);
    // collar under the glass
    ctx.fillStyle = MD; ctx.fillRect(-6, -62, 12, 3);
    // glass: broad muted sky in the upper third, view through below
    ctx.fillStyle = formGrad(ctx, 0, -83, 0, -62, ['#D7FAFA', '#70B5C9', '#345776'], 0.34); lampGlass(ctx); ctx.fill();
    ctx.strokeStyle = MD; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-3, -83); ctx.lineTo(-2.3, -62); ctx.moveTo(3, -83); ctx.lineTo(2.3, -62); ctx.stroke();
    // peaked cap with a lit left plane and a shade right plane
    ctx.fillStyle = MD; ctx.beginPath(); ctx.moveTo(-12, -82); ctx.lineTo(0, -93); ctx.lineTo(12, -82); ctx.closePath(); ctx.fill();
    ctx.fillStyle = MM; ctx.beginPath(); ctx.moveTo(-12, -82); ctx.lineTo(0, -93); ctx.lineTo(1, -82); ctx.closePath(); ctx.fill();
    ctx.fillStyle = ML; ctx.beginPath(); ctx.moveTo(-10, -82.5); ctx.lineTo(0, -91.5); ctx.lineTo(-3, -84); ctx.closePath(); ctx.fill();
    ctx.fillStyle = MD; ctx.beginPath(); ctx.arc(0, -93.5, 1.6, 0, Math.PI * 2); ctx.fill();
  },
  emissive(ctx) {
    ctx.translate(16, 97);
    ctx.fillStyle = formGrad(ctx, 0, -83, 0, -62, ['#FFF6B0', '#FFE08A', '#FFBB58']); lampGlass(ctx); ctx.fill();
    ctx.strokeStyle = 'rgba(52,79,104,0.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-3, -83); ctx.lineTo(-2.3, -62); ctx.moveTo(3, -83); ctx.lineTo(2.3, -62); ctx.stroke();
  },
});

// ── driveway hoop (§4: 54×102, boarded glass, faint 23×16 target, rust-red 26×9 rim,
//    crooked six-strand net, chipped post). The same bend in both driveway games. ──
export const HOOP_RIM = { x: 0, y: -62, rx: 13, ry: 4.5 }; // pivot-relative, 26×9 A rim
/** The crooked net, one geometry for the street and both driveway games (Owner I
 *  can import HOOP_NET / hoopNet): six strands from the rim to a narrower hem
 *  pushed 5 A right, its left side lifted 3 A, one broken strand. */
export const HOOP_NET = (() => {
  const { y, rx, ry } = HOOP_RIM;
  const top = [[], []], bot = [];
  for (let i = 0; i < 6; i++) {
    const t = Math.PI * (i / 5);
    top[1].push([Math.cos(Math.PI - t) * rx, y + Math.sin(t) * ry]);   // front half of the rim
    top[0].push([Math.cos(Math.PI - t) * rx, y - Math.sin(t) * ry]);   // rear half
    bot.push([8.5 + Math.cos(Math.PI - t) * 6.5 + (i === 4 ? 1.5 : 0), y + 19 + Math.sin(t) * 2 - (i <= 1 ? 3 : i === 2 ? 1.5 : 0)]);
  }
  return { top, bot, broken: 2 };
})();
export function hoopNet(ctx, front) {
  const top = HOOP_NET.top[front ? 1 : 0], bot = HOOP_NET.bot;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // front ties 2 A cream, rear ties 1.5 A cool
  ctx.strokeStyle = front ? '#F3EFE4' : '#9FB0BE'; ctx.lineWidth = front ? 2 : 1.5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    if (front && i === HOOP_NET.broken) { // a broken strand: hangs loose halfway
      ctx.moveTo(top[i][0], top[i][1]); ctx.quadraticCurveTo(top[i][0] + 2.5, top[i][1] + 7, top[i][0] + 5, top[i][1] + 10);
      continue;
    }
    const m = [(top[i][0] + bot[i][0]) / 2 + 1, (top[i][1] + bot[i][1]) / 2];
    ctx.moveTo(top[i][0], top[i][1]); ctx.quadraticCurveTo(m[0], m[1] + 1, bot[i][0], bot[i][1]);
  }
  // diagonal ties between neighbouring strands (the mesh)
  for (let i = 0; i < 5; i++) {
    if (front && (i === 1 || i === 2)) continue;
    const a = top[i], b = bot[i + 1], c2 = top[i + 1], d = bot[i];
    ctx.moveTo(a[0], a[1] + 1); ctx.lineTo((c2[0] + b[0]) / 2, (c2[1] + b[1]) / 2);
    ctx.moveTo(c2[0], c2[1] + 1); ctx.lineTo((a[0] + d[0]) / 2, (a[1] + d[1]) / 2);
  }
  ctx.stroke();
  if (front) { // the shaded right strands, still cream but cooler
    ctx.strokeStyle = rgba('#8E9CAA', 0.7); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(top[5][0], top[5][1]); ctx.quadraticCurveTo((top[5][0] + bot[5][0]) / 2 + 1, (top[5][1] + bot[5][1]) / 2 + 1, bot[5][0], bot[5][1]); ctx.stroke();
  }
}

registerObject(O.HOOP, {
  size: [64, 112], pivot: [30, 108],
  shadow: { contact: [10, 3.5], cast: true },
  draw(ctx) {
    T(ctx, 0, 30, 108);
    // footing, then the post: dark green paint chipped to grey steel
    ctx.fillStyle = formGrad(ctx, -8, -4, 8, 0, MAT.stone); rr(ctx, -7, -4, 14, 5, 1.5); ctx.fill();
    const post = (c) => { c.beginPath(); c.rect(-3, -88, 6, 85); };
    rimFill(ctx, post, cylGrad(ctx, -3, 3, ['#5E8C7A', '#2E5A52', '#173A3A']), edgeOf('#173A3A'), 1, 0);
    ctx.fillStyle = rgba('#A8B6BA', 0.85);
    for (const [x, y, w, h] of [[-2.5, -30, 2, 3], [0.5, -46, 1.6, 2.2], [-2.2, -58, 1.5, 4], [1, -14, 1.8, 2]]) { rr(ctx, x, y, w, h, 0.8); ctx.fill(); }
    ctx.fillStyle = rgba('#8A4B36', 0.55); ctx.fillRect(-1.5, -12, 2, 5); // a rust run
    // the bracket bending forward from the post to the board
    ctx.fillStyle = '#173A3A'; ctx.fillRect(-2, -74, 4, 4);
    // board: boarded glass in a painted frame, the faint target above the rim
    const bx = -27, by = -104, bw = 54, bh = 36;
    rimFill(ctx, (c) => rr(c, bx, by, bw, bh, 2.5), '#E8EEF0', edgeOf('#9DB0BA'), 1.2, 1.4);
    ctx.fillStyle = formGrad(ctx, 0, by + 3, 0, by + bh - 3, ['#D7EEF4', '#A9CCD8', '#6F94A8'], 0.4);
    rr(ctx, bx + 3, by + 3, bw - 6, bh - 6, 1.5); ctx.fill();
    // a view through: the sky behind and a soft horizon line, then two board seams
    ctx.fillStyle = 'rgba(203,233,255,0.35)'; ctx.fillRect(bx + 3, by + 3, bw - 6, 10);
    ctx.fillStyle = 'rgba(52,87,118,0.18)'; ctx.fillRect(bx + 3, by + 22, bw - 6, 1.5);
    ctx.fillStyle = 'rgba(52,87,118,0.25)'; ctx.fillRect(bx + 18, by + 3, 1.2, bh - 6); ctx.fillRect(bx + 36, by + 3, 1.2, bh - 6);
    // faint target 23×16
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
    ctx.strokeRect(-11.5, by + bh - 20, 23, 16);
    // weathering: grime along the lower frame where the rain runs off
    ctx.fillStyle = 'rgba(90,96,100,0.22)'; ctx.fillRect(bx + 3, by + bh - 6, bw - 6, 3);
    // board thickness: a slim right return
    ctx.fillStyle = '#7E95A2'; ctx.beginPath(); ctx.moveTo(bx + bw, by + 2); ctx.lineTo(bx + bw + 3, by + 4); ctx.lineTo(bx + bw + 3, by + bh + 1); ctx.lineTo(bx + bw, by + bh); ctx.closePath(); ctx.fill();
    // back half of the net, the rim, then the front of the net
    hoopNet(ctx, false);
    const { y, rx, ry } = HOOP_RIM;
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#8E3A2E';
    ctx.beginPath(); ctx.ellipse(0, y, rx, ry, 0, Math.PI, 0); ctx.stroke(); // back of the rim
    ctx.fillStyle = '#6E2E2A'; ctx.fillRect(-4, y - 4, 8, 3.5);           // rim bracket on the board
    hoopNet(ctx, true);
    ctx.strokeStyle = '#C2502F'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI); ctx.stroke(); // front of the rim
    ctx.strokeStyle = '#E07A4E'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, y - 0.6, rx, ry, 0, 0.75 * Math.PI, 0.98 * Math.PI); ctx.stroke(); // lit left of the rim (matte)
  },
});

// ── flowerpot: terracotta, rim ellipse, geraniums ──
registerObject(O.FLOWERPOT, {
  size: [52, 56], pivot: [26, 53], variants: 2,
  shadow: { contact: [14, 4], cast: true },
  draw(ctx, a) {
    T(ctx, 0, 26, 53);
    const r = rng(a.variant * 13 + 7);
    const pot = (c) => { c.beginPath(); c.moveTo(-14, -26); c.lineTo(14, -26); c.lineTo(10.5, -1.5); c.quadraticCurveTo(0, 1, -10.5, -1.5); c.closePath(); };
    rimFill(ctx, pot, cylGrad(ctx, -14, 14, MAT.terracotta), edgeOf(MAT.terracotta[2]));
    // the rim band and its top ellipse (40 %)
    ctx.fillStyle = cylGrad(ctx, -16, 16, MAT.terracotta); rr(ctx, -16, -30, 32, 7, 2); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(-14, -23, 28, 2);
    ctx.fillStyle = '#5A3A30'; ctx.beginPath(); ctx.ellipse(0, -30, 14, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    // chipped rim (evidence of use)
    ctx.fillStyle = MAT.terracotta[2]; ctx.beginPath(); ctx.moveTo(9, -30); ctx.lineTo(13, -29.5); ctx.lineTo(11, -27); ctx.closePath(); ctx.fill();
    // leaves: rounded, paired, lit on the upper left
    for (let i = 0; i < 14; i++) {
      const ang = -Math.PI / 2 + (r() - 0.5) * 2.6;
      const d = 6 + r() * 10;
      const x = Math.cos(ang) * d * 1.2, y = -32 + Math.sin(ang) * d * 0.8;
      ctx.fillStyle = x < -2 && y < -36 ? '#8FD46A' : r() < 0.5 ? '#4FA956' : '#2F7F52';
      ctx.beginPath(); ctx.ellipse(x, y, 5.5, 4.2, ang, 0, Math.PI * 2); ctx.fill();
    }
    // geranium heads: clusters of five-petal blooms
    const heads = a.variant ? [[-7, -46], [6, -50], [10, -40]] : [[-8, -44], [3, -51], [11, -43]];
    for (const [hx, hy] of heads) {
      for (let k = 0; k < 6; k++) {
        const x = hx + (r() - 0.5) * 8, y = hy + (r() - 0.5) * 6;
        ctx.fillStyle = k < 2 ? '#FF8A86' : k < 5 ? '#E4434E' : '#A73743';
        ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#FFC6B8'; ctx.beginPath(); ctx.arc(hx - 2, hy - 2, 1.4, 0, Math.PI * 2); ctx.fill();
    }
  },
});

// ── bench (§4: 70×39, three bent slats, gap beneath the seat, curved iron legs, worn front left) ──
registerObject(O.BENCH, {
  size: [80, 56], pivot: [40, 52],
  shadow: { contact: [32, 6], cast: true },
  draw(ctx) {
    T(ctx, 0, 40, 52);
    const iron = ['#5C6E80', '#2E3B4C', '#1A2230'];
    // back legs/arms, curved iron
    for (const sx of [-1, 1]) {
      ctx.strokeStyle = iron[1]; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx * 30, 0); ctx.quadraticCurveTo(sx * 33, -10, sx * 30, -18); ctx.lineTo(sx * 31, -40); ctx.stroke();
      ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(sx * 31, -24); ctx.quadraticCurveTo(sx * 35, -27, sx * 34, -32); ctx.stroke();
    }
    // backrest: two slats
    for (const [y, h] of [[-44, 6], [-35, 6]]) {
      rimFill(ctx, (c) => rr(c, -34, y, 68, h, 2), formGrad(ctx, -34, y, -20, y + h + 10, MAT.timber), edgeOf(MAT.timber[2]), 0.8, 1.2);
      ctx.strokeStyle = rgba(MAT.timber[2], 0.35); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-26, y + 3); ctx.quadraticCurveTo(-6, y + 1.5, 14, y + 3.5); ctx.stroke();
    }
    // seat: three slats seen from above (top plane), gaps between them
    for (let i = 0; i < 3; i++) {
      const y = -25 + i * 5.2;
      ctx.fillStyle = i === 0 ? mix(MAT.timber[1], MAT.timber[2], 0.15) : mix(MAT.timber[0], MAT.timber[1], 0.25 + i * 0.1);
      rr(ctx, -35, y, 70, 4.4, 1.5); ctx.fill();
    }
    // front edge of the seat, worn pale at the front left corner
    ctx.fillStyle = formGrad(ctx, -35, -10, 35, -6, MAT.timber); rr(ctx, -35, -10, 70, 4, 1.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,206,0.6)'; ctx.beginPath(); ctx.ellipse(-30, -9, 5, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(-33, -6, 66, 2.5); // shade under the seat
    // front legs, curved iron, gap visible beneath
    for (const sx of [-1, 1]) {
      ctx.strokeStyle = sx < 0 ? iron[0] : iron[1]; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(sx * 28, -8); ctx.quadraticCurveTo(sx * 26, -3, sx * 31, 0); ctx.stroke();
    }
  },
});

// ── rock: a rounded boulder in broad planes, its stone from the region ──
// Pacific basalt with moss, Rockies slate, Fundy red sandstone, Mediterranean
// and Moroccan ochre, Alpine granite (snow-capped on the Jungfrau), else grey.
const ROCK_P = [
  { s: MAT.stone, moss: 'rgba(160,190,110,0.45)' },                                  // 0 default grey
  { s: ['#9AA6AE', '#5E6C78', '#36424F'], moss: 'rgba(96,160,96,0.7)' },             // 1 Pacific basalt
  { s: ['#B4BCC8', '#7A8698', '#465368'], moss: null },                              // 2 Rockies slate
  { s: ['#F0A07E', '#C46244', '#723E42'], moss: 'rgba(130,160,90,0.4)' },             // 3 Fundy red
  { s: ['#F6D3A0', '#D29363', '#8E5A44'], moss: null },                              // 4 ochre
  { s: ['#ECEAE4', '#B4B2AE', '#6E717A'], moss: 'rgba(170,190,120,0.35)', snow: false }, // 5 granite
  { s: ['#ECEAE4', '#B4B2AE', '#6E717A'], moss: null, snow: true },                  // 6 granite under snow
  { s: ['#FFF0CE', '#DFBD91', '#A47F70'], moss: 'rgba(150,180,100,0.35)' },           // 7 limestone (France, Benelux)
];
function rockKind(w) {
  if (w.map === 'jungfrau') return 6;
  switch (w.region) {
    case 'pacific': return 1; case 'rockies': return 2; case 'maritimes': return 3;
    case 'iberia': case 'morocco': return 4; case 'alps': return 5; case 'france': case 'benelux': return 7;
    default: return 0;
  }
}
registerObject(O.ROCK, {
  size: [64, 44], pivot: [32, 40], variants: 3, kinds: [0, 1, 2, 3, 4, 5, 6, 7], kind: rockKind,
  shadow: { contact: [24, 6], cast: true },
  draw(ctx, a) {
    T(ctx, 0, 32, 40);
    const RP = ROCK_P[a.kind || 0] || ROCK_P[0], S = RP.s;
    const r = rng(a.variant * 31 + 3);
    const pts = [];
    const n = 9;
    const flat = a.kind === 2 ? 0.8 : 1; // slate breaks lower and sharper
    for (let i = 0; i < n; i++) {
      const t = Math.PI + (i / (n - 1)) * Math.PI;
      const rad = 1 + (r() - 0.5) * 0.18;
      pts.push([Math.cos(t) * 25 * rad, Math.sin(t) * 26 * rad * flat * (i > 2 && i < 6 ? 1 : 0.9)]);
    }
    const shape = (c) => {
      c.beginPath(); c.moveTo(-25, 0);
      for (let i = 0; i < n; i++) {
        const [x, y] = pts[i], [nx, ny] = pts[Math.min(n - 1, i + 1)];
        if (a.kind === 2) c.lineTo(x, y); else c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      }
      c.lineTo(25, 0); c.quadraticCurveTo(0, 3, -25, 0); c.closePath();
    };
    rimFill(ctx, shape, formGrad(ctx, -20, -26, 20, 0, S), edgeOf(S[2]), 1.4, 1.2);
    ctx.save(); shape(ctx); ctx.clip();
    // a lit top plane, a facet seam, the cool lower band
    ctx.fillStyle = rgba(S[0], 0.75);
    ctx.beginPath(); ctx.moveTo(-20, -15 * flat); ctx.quadraticCurveTo(-12, -27 * flat, 4, -26 * flat); ctx.lineTo(8, -17 * flat); ctx.quadraticCurveTo(-6, -12 * flat, -20, -15 * flat); ctx.fill();
    ctx.strokeStyle = rgba(S[2], 0.45); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(8, -17 * flat); ctx.quadraticCurveTo(14, -10, 12, -1); ctx.moveTo(-20, -15 * flat); ctx.quadraticCurveTo(-12, -8, -14, -1); ctx.stroke();
    if (a.kind === 3 || a.kind === 4) { // sandstone beds
      ctx.strokeStyle = rgba(S[2], 0.3); ctx.lineWidth = 1.2;
      ctx.beginPath(); for (const y of [-8, -13, -19]) { ctx.moveTo(-24, y); ctx.quadraticCurveTo(0, y + 1.5, 24, y - 1); } ctx.stroke();
    }
    const lg = ctx.createLinearGradient(0, -9, 0, 1);
    lg.addColorStop(0, 'rgba(36,32,62,0)'); lg.addColorStop(1, 'rgba(36,32,62,0.35)');
    ctx.fillStyle = lg; ctx.fillRect(-30, -9, 60, 10);
    if (RP.moss) {
      ctx.fillStyle = RP.moss;
      ctx.beginPath(); ctx.ellipse(-8 + r() * 10, -22 * flat, 5, 2.2, 0, 0, Math.PI * 2); ctx.ellipse(-16, -12, 3.5, 1.6, 0, 0, Math.PI * 2);
      if (a.kind === 1) ctx.ellipse(-2, -24, 10, 3.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    if (RP.snow) { // a broken cap of snow with a blue pocket
      ctx.fillStyle = '#F8FCFC';
      ctx.beginPath(); ctx.moveTo(-22, -16); ctx.quadraticCurveTo(-12, -30, 4, -28); ctx.quadraticCurveTo(18, -26, 22, -14);
      ctx.quadraticCurveTo(14, -17, 9, -14); ctx.quadraticCurveTo(2, -19, -6, -15); ctx.quadraticCurveTo(-14, -18, -22, -16); ctx.fill();
      ctx.fillStyle = 'rgba(188,216,239,0.9)'; ctx.beginPath(); ctx.ellipse(10, -17, 6, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },
});

// ── beach umbrella: striped canopy, scalloped hem, pole leaning into the wind ──
// Umbrella cloth by place: Pacific red, Nice blue stripes, Iberian yellow, Ligurian green
const UMB = [
  { a: MAT.fabric, b: ['#FFF8E8', '#F2E4C8', '#C9B08E'], far: '#B8404A' },
  { a: ['#7CC0E8', '#328EB5', '#215E86'], b: ['#FFF8E8', '#F2E4C8', '#C9B08E'], far: '#26668F' },
  { a: ['#FFE07A', '#F2B52E', '#B07A22'], b: ['#FFF8E8', '#F2E4C8', '#C9B08E'], far: '#A8741E' },
  { a: ['#9EDC8A', '#4FA35A', '#2E6A46'], b: ['#FFF8E8', '#F2E4C8', '#C9B08E'], far: '#326E48' },
];
registerObject(O.UMBRELLA, {
  size: [96, 110], pivot: [48, 106], kinds: [0, 1, 2, 3],
  kind: (w) => (w.region === 'france' ? 1 : w.region === 'iberia' ? 2 : w.map === 'cinque' ? 3 : 0),
  shadow: { contact: [5, 2], cast: true },
  draw(ctx, a) {
    const U = UMB[a.kind || 0] || UMB[0];
    T(ctx, 0, 48, 106);
    const lean = 0.07;
    // pole
    ctx.save(); ctx.rotate(lean);
    ctx.fillStyle = cylGrad(ctx, -2, 2, MAT.timber); ctx.fillRect(-2, -86, 4, 86);
    ctx.fillStyle = rgba(OCC, 0.35); ctx.fillRect(-2, -78, 4, 8);
    ctx.fillStyle = '#C9B48E'; ctx.beginPath(); ctx.ellipse(0, -1, 5, 2, 0, 0, Math.PI * 2); ctx.fill(); // sand mound at the foot
    ctx.restore();
    // canopy: a shallow cone seen from above the front; eight panels from the apex
    ctx.save(); ctx.translate(-86 * Math.sin(lean), -86 * Math.cos(lean) + 2); ctx.rotate(lean * 0.6);
    const R = 42, apexY = -18, hemY = 6;
    const hem = (c) => {
      c.beginPath(); c.moveTo(-R, hemY - 6);
      // the far half of the rim is hidden by the cone; the near hem scallops
      for (let i = 0; i < 8; i++) {
        const t0 = Math.PI - (i / 8) * Math.PI, t1 = Math.PI - ((i + 1) / 8) * Math.PI;
        const x1 = Math.cos(t1) * R, y1 = hemY - 6 + Math.sin(t1) * 10;
        const xm = Math.cos((t0 + t1) / 2) * R * 0.92, ym = hemY - 6 + Math.sin((t0 + t1) / 2) * 10 - 3.5;
        c.quadraticCurveTo(xm, ym + 1, x1, y1);
      }
      c.lineTo(0, apexY); c.closePath();
    };
    const cone = (c) => { c.beginPath(); c.moveTo(-R, hemY - 6); c.quadraticCurveTo(-R * 0.55, apexY - 2, 0, apexY); c.quadraticCurveTo(R * 0.55, apexY - 2, R, hemY - 6); c.lineTo(R, hemY - 6); c.closePath(); };
    // panels: alternate red / cream, each modelled left (lit) to right (shade)
    for (let i = 0; i < 8; i++) {
      const t0 = Math.PI - (i / 8) * Math.PI, t1 = Math.PI - ((i + 1) / 8) * Math.PI;
      const x0 = Math.cos(t0) * R, y0 = hemY - 6 + Math.sin(t0) * 10;
      const x1 = Math.cos(t1) * R, y1 = hemY - 6 + Math.sin(t1) * 10;
      const xm = Math.cos((t0 + t1) / 2) * R * 0.92, ym = hemY - 6 + Math.sin((t0 + t1) / 2) * 10 - 3.5;
      const red = i % 2 === 0;
      const lightT = 1 - i / 7;
      const base = red ? U.a : U.b;
      ctx.fillStyle = mix(mix(base[1], base[0], lightT * 0.8), base[2], (1 - lightT) * 0.55);
      ctx.beginPath(); ctx.moveTo(0, apexY); ctx.quadraticCurveTo((x0 * 0.5), (apexY + y0) / 2 - 4, x0, y0); ctx.quadraticCurveTo(xm, ym + 1, x1, y1); ctx.quadraticCurveTo((x1 * 0.5), (apexY + y1) / 2 - 4, 0, apexY); ctx.closePath(); ctx.fill();
    }
    // the far side of the cone (upper half) in sky-filled shade
    ctx.fillStyle = mix('#F2E4C8', '#CBE9FF', 0.2);
    ctx.beginPath(); ctx.moveTo(-R, hemY - 6); ctx.quadraticCurveTo(-R * 0.55, apexY - 2, 0, apexY); ctx.quadraticCurveTo(-R * 0.2, apexY + 6, -R, hemY - 6); ctx.fill();
    ctx.fillStyle = '#EF5244';
    ctx.beginPath(); ctx.moveTo(R, hemY - 6); ctx.quadraticCurveTo(R * 0.55, apexY - 2, 0, apexY); ctx.quadraticCurveTo(R * 0.25, apexY + 6, R, hemY - 6); ctx.fillStyle = U.far; ctx.fill();
    // finial
    ctx.fillStyle = MAT.timber[1]; ctx.beginPath(); ctx.arc(0, apexY - 1.5, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
});

// ── surfboard standing in the sand ──
export function surfboardShape(c, w = 21, h = 88) {
  c.beginPath();
  c.moveTo(0, -h);
  c.bezierCurveTo(w * 0.55, -h + 6, w * 0.52, -h * 0.45, w * 0.42, -6);
  c.quadraticCurveTo(0, 2, -w * 0.42, -6);
  c.bezierCurveTo(-w * 0.52, -h * 0.45, -w * 0.55, -h + 6, 0, -h);
  c.closePath();
}
registerObject(O.SURFBOARD, {
  size: [40, 100], pivot: [20, 96], variants: 2,
  shadow: { contact: [8, 2.5], cast: true },
  draw(ctx, a) {
    T(ctx, 0, 20, 96);
    ctx.rotate(a.variant ? -0.09 : 0.07);
    const deck = a.variant ? ['#FFF6D8', '#F4D9A0', '#C9A46E'] : ['#FFFDF2', '#EEE6D2', '#BFB39C'];
    rimFill(ctx, (c) => surfboardShape(c), formGrad(ctx, -10, -88, 10, -10, deck), edgeOf(deck[2]), 1.2, 0.8);
    ctx.save(); surfboardShape(ctx); ctx.clip();
    // the rail: a darker band down the right side (thickness), stringer, nose band
    ctx.fillStyle = rgba(deck[2], 0.75);
    ctx.beginPath(); ctx.ellipse(9, -44, 4, 46, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = a.variant ? '#197E82' : '#EF5244'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(0, -4); ctx.stroke();
    ctx.fillStyle = a.variant ? '#197E82' : '#EF5244';
    ctx.fillRect(-12, -70, 24, 4); ctx.fillRect(-12, -64, 24, 1.6);
    // wax patches (use)
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.ellipse(-3, -38, 4, 7, 0.1, 0, Math.PI * 2); ctx.ellipse(-4, -24, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
    // damp sand on the buried tail
    ctx.fillStyle = 'rgba(160,120,90,0.45)'; ctx.fillRect(-12, -9, 24, 10);
    ctx.restore();
  },
});

// ── bonfire (§4: three dark logs, bent vermilion outer flame, two split yellow cores, 8 frames at 10 fps) ──
function flame(ctx, f, scaleY = 1) {
  const ph = (f / 8) * Math.PI * 2;
  const sw = Math.sin(ph) * 2.2, sw2 = Math.sin(ph * 2 + 1) * 1.6;
  const h = (38 + Math.sin(ph + 0.7) * 4) * scaleY;
  return {
    outer(c) {
      c.beginPath(); c.moveTo(-14, -10);
      c.bezierCurveTo(-17, -22, -9 + sw2, -24, -8 + sw, -34);
      c.quadraticCurveTo(-5 + sw, -28, -3 + sw2, -30);
      c.bezierCurveTo(-2 + sw, -h * 0.85, 2 + sw * 1.6, -h * 0.95, 5 + sw * 2, -h);   // bent tip
      c.bezierCurveTo(6 + sw, -h * 0.8, 9, -30, 8 + sw2, -28);
      c.quadraticCurveTo(13, -27, 12 + sw2, -33);
      c.bezierCurveTo(18, -24, 17, -16, 14, -10);
      c.quadraticCurveTo(0, -5, -14, -10); c.closePath();
    },
    core(c, side) {
      const x = side * 4.5 + sw * 0.6, top = -h * (side < 0 ? 0.62 : 0.72);
      c.beginPath(); c.moveTo(x - 5, -11);
      c.bezierCurveTo(x - 6, -18, x - 1 + sw2 * 0.5, -20, x + sw * 0.5, top);
      c.bezierCurveTo(x + 3, -20, x + 6, -17, x + 5, -11);
      c.quadraticCurveTo(x, -9, x - 5, -11); c.closePath();
    },
  };
}
function fireLogs(ctx) {
  const logs = [[-0.35, -2, -8], [0.38, 2, -8], [0.05, 0, -4]];
  for (const [ang, ox, oy] of logs) {
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(ang);
    const log = (c) => rr(c, -20, -3.5, 40, 7, 3.5);
    rimFill(ctx, log, formGrad(ctx, 0, -3.5, 0, 3.5, ['#7A5544', '#4A3030', '#2A1C24']), '#1C1420', 0.6, 1);
    ctx.fillStyle = '#9A7058'; ctx.beginPath(); ctx.ellipse(-19.5, 0, 2, 3.3, 0, 0, Math.PI * 2); ctx.fill(); // sawn end
    ctx.fillStyle = '#5E4034'; ctx.beginPath(); ctx.ellipse(-19.5, 0, 1, 1.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // char and embers between the logs
  ctx.fillStyle = '#2A1C24'; ctx.beginPath(); ctx.ellipse(0, -6, 11, 3.5, 0, 0, Math.PI * 2); ctx.fill();
}
// Drawn at 1.3× the authored size: a beach bonfire, the focal light of Cox Bay.
const FIRE_K = 1.3;
registerObject(O.BONFIRE, {
  size: [88, 104], pivot: [44, 98], frames: 8, fps: 10,
  shadow: { contact: [32, 8], cast: false },
  draw(ctx, a) {
    T(ctx, 0, 44, 98); ctx.scale(FIRE_K, FIRE_K);
    // a ring of beach stones, the far ones first
    const st = [[-22, -6, 6], [-11, -11, 5], [3, -12, 5.5], [16, -10, 5], [24, -4, 5.5], [-26, 0, 6], [20, 2, 6], [-12, 3, 6.5], [4, 4, 6.5]];
    for (const [x, y, rad] of st.slice(0, 5)) { ctx.fillStyle = formGrad(ctx, x - rad, y - rad, x + rad, y + rad, MAT.stone); ctx.beginPath(); ctx.ellipse(x, y, rad, rad * 0.62, 0, 0, Math.PI * 2); ctx.fill(); }
    fireLogs(ctx);
    const F = flame(ctx, a.frame);
    ctx.fillStyle = '#E9472E'; F.outer(ctx); ctx.fill();
    ctx.fillStyle = '#FF8A3A'; ctx.save(); ctx.translate(0, 1); ctx.scale(0.78, 0.82); F.outer(ctx); ctx.restore(); ctx.fill();
    ctx.fillStyle = '#FFD45C'; F.core(ctx, -1); ctx.fill(); F.core(ctx, 1); ctx.fill();
    for (const [x, y, rad] of st.slice(5)) { ctx.fillStyle = formGrad(ctx, x - rad, y - rad, x + rad, y + rad, MAT.stone); ctx.beginPath(); ctx.ellipse(x, y, rad, rad * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,148,63,0.25)'; ctx.beginPath(); ctx.ellipse(x, y - rad * 0.3, rad * 0.7, rad * 0.3, 0, Math.PI, 0); ctx.fill(); }
  },
  emissive(ctx, a) {
    T(ctx, 0, 44, 98); ctx.scale(FIRE_K, FIRE_K);
    const F = flame(ctx, a.frame);
    ctx.fillStyle = 'rgba(255,110,50,0.9)'; F.outer(ctx); ctx.fill();
    ctx.fillStyle = '#FFA048'; ctx.save(); ctx.translate(0, 1); ctx.scale(0.78, 0.82); F.outer(ctx); ctx.restore(); ctx.fill();
    ctx.fillStyle = '#FFE27A'; F.core(ctx, -1); ctx.fill(); F.core(ctx, 1); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,50,0.55)'; ctx.beginPath(); ctx.ellipse(0, -6, 10, 3, 0, 0, Math.PI * 2); ctx.fill(); // embers
  },
});

// ── driftwood: bleached logs and a root crown, pale on top, damp beneath ──
registerObject(O.DRIFTWOOD, {
  size: [96, 48], pivot: [48, 44], variants: 2,
  shadow: { contact: [34, 6], cast: true },
  draw(ctx, a) {
    T(ctx, 0, 48, 44);
    const r = rng(a.variant * 17 + 5);
    const logs = a.variant ? [[-6, -14, 70, 9, -0.12], [8, -6, 62, 10, 0.08]] : [[0, -16, 64, 8, 0.18], [-8, -7, 76, 11, -0.05], [18, -20, 30, 6, -0.5]];
    for (const [x, y, len, th, ang] of logs) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      const log = (c) => { c.beginPath(); c.moveTo(-len / 2, -th / 2 + 1); c.quadraticCurveTo(0, -th / 2 - 1.5, len / 2, -th / 2 + 2); c.lineTo(len / 2 + 1, th / 2 - 1); c.quadraticCurveTo(0, th / 2 + 1, -len / 2, th / 2); c.closePath(); };
      rimFill(ctx, log, formGrad(ctx, 0, -th / 2, 0, th / 2, MAT.driftwood), edgeOf(MAT.driftwood[2]), 0.8, 1.4);
      ctx.strokeStyle = rgba(MAT.driftwood[2], 0.6); ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) { const yy = (r() - 0.5) * th * 0.6; ctx.moveTo(-len / 2 + 4 + r() * 8, yy); ctx.quadraticCurveTo(0, yy + (r() - 0.5) * 2, len / 2 - 6 - r() * 8, yy + (r() - 0.5) * 2); }
      ctx.stroke();
      ctx.fillStyle = '#E6D8BF'; ctx.beginPath(); ctx.ellipse(-len / 2, 0.5, 2, th / 2 - 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // a root crown on the near log, twisted
    ctx.strokeStyle = MAT.driftwood[1]; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); const rx = logs[1][0] + logs[1][2] / 2 - 2, ry = logs[1][1];
    ctx.moveTo(rx, ry); ctx.quadraticCurveTo(rx + 6, ry - 10, rx + 4, ry - 16); ctx.moveTo(rx, ry); ctx.quadraticCurveTo(rx + 10, ry - 3, rx + 13, ry - 8); ctx.stroke();
    ctx.fillStyle = 'rgba(134,119,106,0.45)'; ctx.fillRect(-40, -2, 80, 2.5); // damp line where it sits
  },
});

// ═══ INTERIOR: Youssef's house (§4 Interiors) ═══
// Morning light crosses the room from the upper left. Furniture stands with
// its back to the rear wall; the near wall is cut away above the skirting.

const WOOD = ['#E6B27A', '#B97848', '#6E4234'];
const WOOD_D = ['#C68A5A', '#8C5638', '#55322C'];

registerObject(O.BED, {
  size: [72, 128], pivot: [36, 124],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 36, 124);
    // headboard against the wall
    rimFill(ctx, (c) => rr(c, -30, -120, 60, 30, 4), formGrad(ctx, -30, -120, 30, -90, WOOD), edgeOf(WOOD[2]));
    ctx.fillStyle = rgba(WOOD[2], 0.35); rr(ctx, -24, -114, 48, 18, 3); ctx.fill();
    // frame side (right return) and foot
    ctx.fillStyle = WOOD[2]; ctx.fillRect(28, -92, 4, 84);
    // mattress top, seen from above: sheet, then the duvet folded back
    ctx.fillStyle = '#F6F1E6'; rr(ctx, -28, -96, 56, 84, 5); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.18); ctx.fillRect(-28, -96, 56, 6); // under the headboard
    // pillow
    rimFill(ctx, (c) => rr(c, -20, -90, 40, 15, 6), formGrad(ctx, -20, -90, 20, -75, ['#FFFFFF', '#EEF0F2', '#C7CDD6']), '#AEB6C2', 0.6, 1);
    ctx.strokeStyle = 'rgba(160,168,180,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -84); ctx.quadraticCurveTo(0, -81, 6, -85); ctx.stroke(); // the dent
    // duvet: navy blue with a turned-down cream edge, two folds
    const duvet = (c) => { c.beginPath(); c.moveTo(-29, -66); c.quadraticCurveTo(0, -69, 29, -66); c.lineTo(30, -12); c.quadraticCurveTo(0, -9, -30, -12); c.closePath(); };
    rimFill(ctx, duvet, formGrad(ctx, -30, -66, 30, -12, ['#6E9CD6', '#3D6DB0', '#264A82']), edgeOf('#264A82'), 1, 1);
    ctx.fillStyle = '#F4EAD6'; ctx.beginPath(); ctx.moveTo(-29, -66); ctx.quadraticCurveTo(0, -69, 29, -66); ctx.lineTo(29, -59); ctx.quadraticCurveTo(0, -61, -29, -59); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(38,74,130,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-18, -52); ctx.quadraticCurveTo(-12, -36, -16, -20); ctx.moveTo(10, -50); ctx.quadraticCurveTo(16, -40, 12, -24); ctx.stroke();
    ctx.fillStyle = 'rgba(203,233,255,0.18)'; ctx.fillRect(-28, -58, 20, 40); // window light on the duvet
    // the front face of the bed (duvet overhang, then the frame)
    ctx.fillStyle = '#264A82'; rr(ctx, -30, -13, 60, 6, 2); ctx.fill();
    rimFill(ctx, (c) => rr(c, -30, -8, 60, 6, 1.5), formGrad(ctx, -30, -8, 30, -2, WOOD), edgeOf(WOOD[2]), 0.5, 1);
    ctx.fillStyle = WOOD[2]; ctx.fillRect(-29, -2, 4, 2); ctx.fillRect(25, -2, 4, 2);
  },
});

registerObject(O.SHELF, {
  size: [64, 132], pivot: [30, 128],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 30, 128);
    const W = 52, H = 120;
    // case with a slim right return and a top plane
    ctx.fillStyle = WOOD_D[2]; ctx.beginPath(); ctx.moveTo(W / 2, -H); ctx.lineTo(W / 2 + 6, -H + 4); ctx.lineTo(W / 2 + 6, -1); ctx.lineTo(W / 2, 0); ctx.closePath(); ctx.fill();
    rimFill(ctx, (c) => rr(c, -W / 2, -H, W, H, 2), formGrad(ctx, -W / 2, -H, W / 2, 0, WOOD_D), edgeOf(WOOD_D[2]), 0.6, 0.8);
    ctx.fillStyle = WOOD[0]; ctx.fillRect(-W / 2, -H - 6, W, 7);
    ctx.fillStyle = 'rgba(203,233,255,0.15)'; ctx.fillRect(-W / 2, -H - 6, W, 3);
    // four bays: the back panel in shade, books, a plant, a framed photo
    const bays = [-112, -84, -56, -28];
    const r = rng(29);
    const bookCols = ['#D24C45', '#3D6DB0', '#F2C14E', '#2E8C6A', '#E6E1D3', '#8A5AA6', '#E07A4E', '#264A82'];
    for (let b = 0; b < 4; b++) {
      const y0 = bays[b], h = 23;
      ctx.fillStyle = mix(WOOD_D[2], OCC, 0.3); ctx.fillRect(-W / 2 + 4, y0, W - 8, h);
      ctx.fillStyle = rgba(OCC, 0.35); ctx.fillRect(-W / 2 + 4, y0, W - 8, 4); // shelf above shades the bay
      let x = -W / 2 + 5;
      while (x < W / 2 - 8) {
        if (b === 1 && x > -6 && x < 4) { // a small photo frame leaning
          ctx.fillStyle = '#F6EBD8'; rr(ctx, x, y0 + 7, 12, 15, 1); ctx.fill();
          ctx.fillStyle = '#70B5C9'; ctx.fillRect(x + 2, y0 + 9, 8, 6); ctx.fillStyle = '#54B857'; ctx.fillRect(x + 2, y0 + 15, 8, 5);
          x += 14; continue;
        }
        if (b === 3 && x > 6) { // a trailing plant
          ctx.fillStyle = MAT.terracotta[1]; rr(ctx, x, y0 + 13, 11, 10, 2); ctx.fill();
          ctx.fillStyle = '#4FA956'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(x + 2 + k * 2, y0 + 12 - (k % 2) * 3, 3, 2, k, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = '#2F8A55'; ctx.beginPath(); ctx.ellipse(x + 1, y0 + 25, 2.5, 4, 0.3, 0, Math.PI * 2); ctx.fill();
          break;
        }
        const bw = 3.5 + r() * 3.5, bh = 14 + r() * 8;
        const col = bookCols[Math.floor(r() * bookCols.length)];
        const lean = r() < 0.12;
        ctx.save(); ctx.translate(x, y0 + h); if (lean) ctx.rotate(0.18);
        ctx.fillStyle = formGrad(ctx, 0, -bh, bw, 0, [mix(col, '#FFFFFF', 0.25), col, mix(col, INK, 0.4)]);
        rr(ctx, 0, -bh, bw, bh, 0.8); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0.6, -bh + 3, bw - 1.2, 1.2);
        ctx.restore();
        x += bw + 0.6 + (lean ? 2 : 0);
      }
      // shelf board front edge
      ctx.fillStyle = WOOD[1]; ctx.fillRect(-W / 2 + 2, y0 + h, W - 4, 4);
      ctx.fillStyle = WOOD[0]; ctx.fillRect(-W / 2 + 2, y0 + h, W - 4, 1.2);
    }
    ctx.fillStyle = WOOD_D[1]; ctx.fillRect(-W / 2, -4, W, 4);
  },
});

registerObject(O.DESK, {
  size: [76, 104], pivot: [36, 100],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 36, 100);
    // legs and a drawer pedestal on the right
    ctx.fillStyle = WOOD[2]; ctx.fillRect(-28, -36, 4, 36); ctx.fillRect(25, -36, 4, 36);
    ctx.fillStyle = rgba(OCC, 0.5); ctx.fillRect(-24, -36, 30, 6);
    rimFill(ctx, (c) => rr(c, 6, -36, 22, 34, 1.5), formGrad(ctx, 6, -36, 28, 0, WOOD), edgeOf(WOOD[2]), 0.5, 0.8);
    ctx.fillStyle = WOOD[2]; ctx.fillRect(9, -24, 16, 1.5); ctx.fillStyle = MAT.brass[1]; ctx.fillRect(15, -31, 4, 1.6); ctx.fillRect(15, -19, 4, 1.6);
    // top: plane above the front edge (depth 26)
    box(ctx, -30, -36, 60, 4, 26, WOOD, { ret: 4, radius: 1.5 });
    const ty = -66; // far edge of the top
    // warm lamp at the back left: bent arm, shade, bulb
    ctx.strokeStyle = '#3A4450'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-22, ty + 10); ctx.lineTo(-20, ty - 8); ctx.lineTo(-10, ty - 18); ctx.stroke();
    ctx.fillStyle = '#3A4450'; ctx.beginPath(); ctx.ellipse(-22, ty + 10, 6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -16, ty - 26, -2, ty - 12, ['#F0C75E', '#D99A2E', '#8E5A22']);
    ctx.beginPath(); ctx.moveTo(-16, ty - 22); ctx.lineTo(-6, ty - 26); ctx.lineTo(-1, ty - 14); ctx.lineTo(-13, ty - 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFF1C8'; ctx.beginPath(); ctx.ellipse(-7, ty - 12.5, 5, 1.8, -0.3, 0, Math.PI * 2); ctx.fill();
    // open notebook with pencil lines, left of centre
    ctx.save(); ctx.translate(-8, ty + 15); ctx.rotate(-0.06);
    ctx.fillStyle = '#C9C3B6'; rr(ctx, -12, -7, 24, 14, 1); ctx.fill();
    ctx.fillStyle = '#FFFDF6'; rr(ctx, -11.5, -7.5, 11, 13.5, 1); ctx.fill(); rr(ctx, 0.5, -7.5, 11, 13.5, 1); ctx.fill();
    ctx.fillStyle = 'rgba(52,79,104,0.45)'; for (let k = 0; k < 4; k++) { ctx.fillRect(-9.5, -4.5 + k * 3, 7.5, 0.9); ctx.fillRect(2.5, -4.5 + k * 3, 6 + (k % 2), 0.9); }
    ctx.fillStyle = 'rgba(36,32,62,0.2)'; ctx.fillRect(-0.5, -7.5, 1, 13.5);
    ctx.restore();
    ctx.strokeStyle = '#F2C14E'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(4, ty + 21); ctx.lineTo(13, ty + 17); ctx.stroke();
    // the camera: a small black body with a brass edge and a lens
    const cx = 16, cy = ty + 10;
    rimFill(ctx, (c) => rr(c, cx - 8, cy - 6, 16, 10, 2), formGrad(ctx, cx - 8, cy - 6, cx + 8, cy + 4, ['#5A6270', '#2E3440', '#161A22']), '#0E1016', 0.5, 0.8);
    ctx.fillStyle = MAT.brass[0]; ctx.fillRect(cx - 8, cy - 6, 16, 1.2);
    ctx.fillStyle = '#20242C'; ctx.beginPath(); ctx.ellipse(cx + 1, cy + 1, 4.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4C6E88'; ctx.beginPath(); ctx.ellipse(cx + 0.5, cy + 0.5, 2.4, 1.9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2E3440'; ctx.fillRect(cx - 7, cy - 9, 5, 3.2);
    // the laptop lid against the wall (benchmark running: a dim screen)
    ctx.fillStyle = '#9AA4AE'; rr(ctx, 0, ty - 16, 22, 16, 1.5); ctx.fill();
    ctx.fillStyle = '#26323E'; rr(ctx, 1.5, ty - 14.5, 19, 12.5, 1); ctx.fill();
    ctx.fillStyle = 'rgba(112,181,201,0.6)'; for (let k = 0; k < 4; k++) ctx.fillRect(3.5, ty - 12 + k * 2.6, 6 + ((k * 5) % 9), 1);
    ctx.fillStyle = '#C4CCD4'; ctx.fillRect(-1, ty, 24, 2.4);
  },
  emissive(ctx) {
    T(ctx, 0, 36, 100);
    const ty = -66;
    ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.ellipse(-7, ty - 12.5, 5, 1.8, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(112,181,201,0.55)'; rr(ctx, 1.5, ty - 14.5, 19, 12.5, 1); ctx.fill();
  },
});

registerObject(O.COUNTER, {
  size: [72, 92], pivot: [33, 88],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 33, 88);
    // cabinets: two doors with recessed panels, a toe kick, brass pulls
    const cab = ['#F2EDE2', '#D9D2C2', '#A59D8E'];
    box(ctx, -31, -2, 62, 40, 0, cab, { ret: 5, radius: 1.5 });
    ctx.fillStyle = rgba(OCC, 0.4); ctx.fillRect(-31, -4, 62, 4);
    for (const x of [-28, 1]) {
      ctx.fillStyle = rgba(cab[2], 0.5); rr(ctx, x, -38, 27, 32, 1.5); ctx.fill();
      ctx.fillStyle = formGrad(ctx, x, -36, x + 25, -8, cab); rr(ctx, x + 1.5, -36.5, 24, 29, 1.2); ctx.fill();
      ctx.fillStyle = MAT.brass[2]; ctx.fillRect(x + (x < 0 ? 21 : 3), -30, 1.8, 8);
    }
    ctx.fillStyle = rgba('#8A7E6C', 0.6); ctx.fillRect(-28, -33, 2, 3); // a scuff by the handle
    // worktop: butcher block, the front edge then its plane
    box(ctx, -33, -42, 66, 5, 22, ['#E8C08A', '#C48A55', '#7A4C36'], { ret: 5, radius: 1.5 });
    const ty = -69;
    ctx.strokeStyle = 'rgba(122,76,54,0.3)'; ctx.lineWidth = 1;
    for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(-33 + k * 13.2, ty); ctx.lineTo(-33 + k * 13.2, ty + 22); ctx.stroke(); }
    // kettle (left), a fruit bowl, and the packing list held by a mug (right)
    rimFill(ctx, (c) => { c.beginPath(); c.moveTo(-24, ty + 14); c.quadraticCurveTo(-25, ty + 1, -16, ty); c.quadraticCurveTo(-7, ty + 1, -8, ty + 14); c.closePath(); }, cylGrad(ctx, -25, -7, MAT.metal), edgeOf(MAT.metal[2]), 0.6, 0.8);
    ctx.strokeStyle = '#344F68'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-21, ty + 1); ctx.quadraticCurveTo(-16, ty - 6, -11, ty + 1); ctx.stroke();
    ctx.fillStyle = '#344F68'; ctx.beginPath(); ctx.moveTo(-8, ty + 6); ctx.lineTo(-3, ty + 3); ctx.lineTo(-8, ty + 9); ctx.fill();
    ctx.fillStyle = '#F6F1E6'; ctx.save(); ctx.translate(8, ty + 12); ctx.rotate(0.12); rr(ctx, -6, -8, 14, 16, 0.8); ctx.fill();
    ctx.fillStyle = 'rgba(52,79,104,0.5)'; for (let k = 0; k < 5; k++) ctx.fillRect(-4, -5 + k * 2.8, 8 + (k === 4 ? -4 : 0), 0.9);
    ctx.fillStyle = '#5E8C59'; for (let k = 0; k < 4; k++) ctx.fillRect(-4.5, -5.3 + k * 2.8, 1.4, 1.4); // ticks: nearly done
    ctx.restore();
    ctx.fillStyle = cylGrad(ctx, 16, 25, ['#FF9781', '#D24C45', '#8E3B36']); rr(ctx, 16, ty + 4, 9, 10, 1.5); ctx.fill();
    ctx.fillStyle = '#5A3A30'; ctx.beginPath(); ctx.ellipse(20.5, ty + 4.5, 4.4, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#B8453F'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(26, ty + 9, 2.6, -1.2, 1.2); ctx.stroke();
  },
});

// ── the fridge (§4: white 54×101, door radius 5, cream side return, narrow long handle).
//    Mid-pass C3 / A-F 4: the door tells the truth. The body is drawn once (both
//    O.FRIDGE and O.FRIDGE_BARE); the souvenirs are a separate overlay drawn by
//    the FRIDGE spec's `live` layer from the ids set with setFridgeDoor():
//      owned  → a 5–7 A raised colour mark in that city's slot
//      extra  → story-only magnets (new_york, and ottawa as skewed paper, no brass)
//      stolen → a pale ghost with a broken bottom edge (where it sat)
//    First morning: nothing set → zero marks. Theft changes exactly the stolen ids.
//    The overlay is baked once per (door signature, raster) and blitted per frame.
export const FRIDGE_ORDER = ['vancouver', 'nanaimo', 'tofino', 'montreal', 'quebec_city', 'moncton', 'halifax',
  'amsterdam', 'cannes', 'nice', 'monaco', 'barcelona', 'malaga', 'nerja', 'larache', 'new_york',
  'paris', 'milan', 'lake_como', 'la_spezia', 'interlaken', 'lucerne', 'rabat', 'ottawa'];
const MAGNET_COL = {
  vancouver: '#087B80', nanaimo: '#D98E3B', tofino: '#255390', montreal: '#C8553D', quebec_city: '#4E9A80',
  moncton: '#A9443A', halifax: '#D24C45', amsterdam: '#E07A2E', cannes: '#C83346', nice: '#328EB5',
  monaco: '#D9B44A', barcelona: '#8A63A0', malaga: '#C9893A', nerja: '#49B6C5', larache: '#3FA68A',
  new_york: '#F2C14E', paris: '#E55570', milan: '#9C8C78', lake_como: '#4B8884', la_spezia: '#E8836B',
  interlaken: '#5E7FB0', lucerne: '#A44E3D', rabat: '#B76242', ottawa: '#B83B31',
};
// eight on the freezer door, sixteen on the main door; the handle side stays clear
const FRIDGE_SLOTS = (() => {
  const r = rng(77), out = {};
  const cols = [-22, -12, -2, 8], rows = [-92, -79, -54, -43, -32, -21];
  FRIDGE_ORDER.forEach((id, i) => {
    out[id] = { x: cols[i % 4] + (r() - 0.5) * 3, y: rows[Math.floor(i / 4)] + (r() - 0.5) * 3, rot: (r() - 0.5) * 0.3, shape: i % 4, size: 5.5 + r() * 1.5 };
  });
  return out;
})();

const door = { owned: new Set(), extra: new Set(), stolen: new Set(), sig: '' };
/** Owner A calls this on load, collection, theft and restoration (ids as in data/magnets.js). */
export function setFridgeDoor({ owned = [], extra = [], stolen = [] } = {}) {
  door.owned = new Set(owned); door.extra = new Set(extra); door.stolen = new Set(stolen);
  door.sig = [...door.owned].sort().join(',') + '|' + [...door.extra].sort().join(',') + '|' + [...door.stolen].sort().join(',');
}
export const fridgeDoorState = () => ({ owned: [...door.owned], extra: [...door.extra], stolen: [...door.stolen], sig: door.sig });

function markShape(ctx, k, s) {
  ctx.beginPath();
  if (k === 0) rr(ctx, -s / 2, -s * 0.4, s, s * 0.8, 1.2);
  else if (k === 1) ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
  else if (k === 2) { ctx.moveTo(-s / 2, s * 0.42); ctx.lineTo(-s / 2, -s * 0.08); ctx.lineTo(0, -s * 0.5); ctx.lineTo(s / 2, -s * 0.08); ctx.lineTo(s / 2, s * 0.42); ctx.closePath(); }
  else ctx.ellipse(0, 0, s * 0.6, s * 0.38, 0, 0, Math.PI * 2);
}
function ownedMark(ctx, id, sl) {
  const col = MAGNET_COL[id] || '#D24C45';
  ctx.save(); ctx.translate(sl.x, sl.y); ctx.rotate(sl.rot);
  if (id === 'ottawa') { // the handmade one: skewed paper, pencil edge, a red gable, no brass
    ctx.rotate(-0.14);
    ctx.fillStyle = 'rgba(120,110,96,0.35)'; ctx.fillRect(-3.2, -2.6, 7, 6.6);
    ctx.fillStyle = '#F6EEDC'; ctx.beginPath(); ctx.moveTo(-3.6, -3.2); ctx.lineTo(3.4, -3.5); ctx.lineTo(3.7, 3.2); ctx.lineTo(-3.4, 3.4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,86,80,0.7)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-2.2, 1.6); ctx.lineTo(0, -1.8); ctx.lineTo(2.2, 1.6); ctx.closePath(); ctx.fill();
    ctx.restore(); return;
  }
  const s = sl.size;
  // raised enamel: the darker return below, then the face lit from the upper left (matte)
  ctx.save(); ctx.translate(0.5, 1); markShape(ctx, sl.shape, s); ctx.fillStyle = mix(col, INK, 0.5); ctx.fill(); ctx.restore();
  markShape(ctx, sl.shape, s);
  ctx.fillStyle = formGrad(ctx, -s / 2, -s / 2, s / 2, s / 2, [mix(col, '#FFFFFF', 0.22), col, mix(col, INK, 0.2)]); ctx.fill();
  ctx.restore();
}
function ghostMark(ctx, id, sl) {
  // a pale, cleaner patch where the magnet kept the sun and grease off, its bottom edge broken
  const s = sl.size + 0.6;
  ctx.save(); ctx.translate(sl.x, sl.y); ctx.rotate(sl.rot);
  markShape(ctx, sl.shape, s); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(-s, -s, s * 2, s * 1.18); ctx.rect(s * 0.15, s * 0.18, s, s); ctx.clip('evenodd');
  markShape(ctx, sl.shape, s); ctx.strokeStyle = 'rgba(150,138,116,0.55)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.restore();
  ctx.restore();
}
/** The door overlay as an ArtSpec (same box and pivot as the fridge); a = { owned, extra, stolen }. */
export const FRIDGE_DOOR = {
  size: [68, 116], pivot: [32, 112], shadow: null,
  draw(ctx, a) {
    T(ctx, 0, 32, 112);
    const on = new Set([...(a.owned || []), ...(a.extra || [])]);
    for (const id of FRIDGE_ORDER) {
      const sl = FRIDGE_SLOTS[id];
      if (on.has(id)) ownedMark(ctx, id, sl);
      else if ((a.stolen || []).includes(id)) ghostMark(ctx, id, sl);
    }
  },
};
const doorCache = { sig: null, raster: 0, s: null };
function drawDoor(ctx, raster) {
  if (!door.sig || door.sig === '||') return; // nothing on the door
  if (doorCache.sig !== door.sig || doorCache.raster !== raster) {
    doorCache.s = bake(FRIDGE_DOOR, { raster, extra: { owned: [...door.owned], extra: [...door.extra], stolen: [...door.stolen] } });
    doorCache.sig = door.sig; doorCache.raster = raster;
  }
  const s = doorCache.s, k = 1 / s.pxPerA;
  ctx.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, -s.pivot.x, -s.pivot.y, s.sw * k, s.sh * k);
}

function fridgeBody(ctx) {
  const W = 54, H = 101, x = -W / 2 - 3;
  // cream side return
  ctx.fillStyle = formGrad(ctx, W / 2 - 3, -H, W / 2 + 6, 0, ['#F4EEDC', '#E2D8BE', '#BFB296']);
  ctx.beginPath(); ctx.moveTo(x + W, -H + 2); ctx.lineTo(x + W + 8, -H + 6); ctx.lineTo(x + W + 8, -2); ctx.lineTo(x + W, 0); ctx.closePath(); ctx.fill();
  // top plane
  ctx.fillStyle = '#F7FAFA'; rr(ctx, x, -H - 8, W + 2, 10, 4); ctx.fill();
  ctx.fillStyle = 'rgba(203,233,255,0.25)'; ctx.fillRect(x + 3, -H - 7, W - 4, 4);
  // two doors with 5 A radius, lit from upper left (enamel), seam between
  const dr = (c, y, h) => rr(c, x, y, W, h, 5);
  rimFill(ctx, (c) => dr(c, -H, 36), formGrad(ctx, x, -H, x + W, -H + 36, MAT.enamel), edgeOf(MAT.enamel[2]), 0.8, 0.8);
  rimFill(ctx, (c) => dr(c, -H + 38, 62), formGrad(ctx, x, -H + 38, x + W, 0, MAT.enamel), edgeOf(MAT.enamel[2]), 0.8, 0.8);
  ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(x + 2, -H + 36, W - 4, 2);
  // broad sky fill across the upper third of the lit door
  const sky = ctx.createLinearGradient(0, -H, 0, -H + 22);
  sky.addColorStop(0, 'rgba(203,233,255,0.24)'); sky.addColorStop(1, 'rgba(203,233,255,0)');
  ctx.save(); rr(ctx, x, -H, W, 36, 5); ctx.clip(); ctx.fillStyle = sky; ctx.fillRect(x, -H, W, 22); ctx.restore();
  // narrow long handles on the right
  for (const [y0, y1] of [[-H + 8, -H + 30], [-H + 44, -H + 76]]) {
    ctx.fillStyle = '#9AA6AE'; rr(ctx, x + W - 7, y0, 3, y1 - y0, 1.5); ctx.fill();
    ctx.fillStyle = '#C3CDD2'; ctx.fillRect(x + W - 7, y0 + 1, 1, y1 - y0 - 2);
  }
  // kick plate
  ctx.fillStyle = '#4A5260'; rr(ctx, x + 3, -5, W - 6, 4, 1); ctx.fill();
}
const FRIDGE_SPEC = {
  size: [68, 116], pivot: [32, 112],
  shadow: { contact: null, cast: true },
  draw(ctx) { T(ctx, 0, 32, 112); fridgeBody(ctx); },
  live(ctx, a) { drawDoor(ctx, a.scene?.raster || 64); },
};
registerObject(O.FRIDGE, FRIDGE_SPEC);
registerObject(O.FRIDGE_BARE, { ...FRIDGE_SPEC, live: undefined }); // the body only; the overlay comes from O.FRIDGE's live layer

registerObject(O.TABLE, {
  size: [72, 72], pivot: [36, 66],
  shadow: { contact: [22, 6], cast: true },
  draw(ctx) {
    T(ctx, 0, 36, 66);
    // pedestal and splayed feet
    ctx.fillStyle = WOOD[2];
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-4, -4, -3, -12); ctx.lineTo(3, -12); ctx.quadraticCurveTo(4, -4, 14, 0); ctx.lineTo(10, 1); ctx.quadraticCurveTo(0, -3, -10, 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = cylGrad(ctx, -4, 4, WOOD); ctx.fillRect(-4, -32, 8, 22);
    ctx.fillStyle = rgba(OCC, 0.45); ctx.fillRect(-4, -32, 8, 6);
    // round top: an ellipse at 40 %, with its thickness
    const R = 30, cy = -40;
    ctx.fillStyle = WOOD[2]; ctx.beginPath(); ctx.ellipse(0, cy + 4, R, R * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -R, cy, R, cy + 4, WOOD); ctx.beginPath(); ctx.ellipse(0, cy + 2, R, R * 0.4, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -R * 0.7, cy - R * 0.4, R * 0.7, cy + R * 0.4, ['#F0C48C', '#D2955E', '#A46A44']);
    ctx.beginPath(); ctx.ellipse(0, cy, R, R * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    // the light from the window across the top, a tea glass and a plate with a bagel
    ctx.fillStyle = 'rgba(255,240,206,0.3)'; ctx.beginPath(); ctx.ellipse(-10, cy - 3, 14, 4, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#F6F1E6'; ctx.beginPath(); ctx.ellipse(-8, cy, 9, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#C9C3B6'; ctx.beginPath(); ctx.ellipse(-8, cy + 0.6, 6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#D9A060'; ctx.beginPath(); ctx.ellipse(-8, cy - 1.2, 5, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#A0662F'; ctx.beginPath(); ctx.ellipse(-8, cy - 1.4, 1.8, 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(215,250,250,0.7)'; rr(ctx, 9, cy - 10, 6, 9, 1.5); ctx.fill();
    ctx.fillStyle = 'rgba(198,120,60,0.8)'; ctx.fillRect(9.5, cy - 6, 5, 4.6);
    ctx.fillStyle = 'rgba(52,87,118,0.35)'; ctx.fillRect(13.5, cy - 10, 1.5, 9);
  },
});

registerObject(O.COUCH, {
  size: [84, 66], pivot: [42, 62],
  shadow: { contact: [34, 6], cast: true },
  draw(ctx) {
    T(ctx, 0, 42, 62);
    const F = ['#6FC3B0', '#309188', '#1D5E5E'];
    // backrest, then the seat cushions (top planes), arms, front
    rimFill(ctx, (c) => rr(c, -36, -52, 72, 24, 8), formGrad(ctx, -36, -52, 36, -28, F), edgeOf(F[2]), 1, 1.2);
    ctx.fillStyle = rgba(F[2], 0.35); ctx.fillRect(-1, -50, 2, 22); // the seam between back cushions
    for (const x of [-30, 1]) {
      ctx.fillStyle = formGrad(ctx, x, -32, x + 29, -18, [mix(F[0], '#FFFFFF', 0.15), F[0], F[1]]);
      rr(ctx, x, -32, 29, 16, 5); ctx.fill();
    }
    ctx.fillStyle = 'rgba(29,94,94,0.3)'; ctx.beginPath(); ctx.ellipse(-16, -24, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill(); // a dent where he sits
    // arms (rounded, lit on the left)
    for (const sx of [-1, 1]) {
      const ax = sx < 0 ? -42 : 30;
      rimFill(ctx, (c) => rr(c, ax, -38, 12, 34, 6), formGrad(ctx, ax, -38, ax + 12, -4, sx < 0 ? F : [F[1], F[1], F[2]]), edgeOf(F[2]), 0.8, 1);
    }
    // front of the seat
    rimFill(ctx, (c) => rr(c, -31, -17, 62, 13, 4), formGrad(ctx, -31, -17, 31, -4, [F[1], F[1], F[2]]), edgeOf(F[2]), 0.5, 1);
    ctx.fillStyle = rgba(F[2], 0.5); ctx.fillRect(-1, -17, 2, 13);
    // a folded cream throw over the right arm
    ctx.fillStyle = formGrad(ctx, 28, -40, 44, -16, ['#FFF6E2', '#F0DFC0', '#C9B08E']);
    ctx.beginPath(); ctx.moveTo(28, -40); ctx.lineTo(42, -38); ctx.lineTo(43, -16); ctx.lineTo(30, -18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#C9B08E'; ctx.fillRect(30, -30, 12, 1.4);
    // feet
    ctx.fillStyle = WOOD[2]; ctx.fillRect(-38, -4, 5, 4); ctx.fillRect(33, -4, 5, 4);
  },
});

// ── interaction cues (mid-pass C4): one cream speech silhouette with a 2 px ink
//    perimeter, three round dots (talk) or a one-line camera (photo). No black
//    staircase, no drop shadow, no pulsing dot. Authored so that 1 CSS px at the
//    desktop field tile (58.18 px) = 1.1 A: body 28×19 px, tail 6 px, 2 px ink.
//    `screen: [w, h]` is the intended CSS size (body + tail) for a renderer that
//    draws cues at constant display size; the pivot is the tail tip. ──
const PX = 64 / 58.18;
const PAPER = '#FFFDF2', PINK = '#142C46';
function bubblePath(c, w, h, r, tail, tipDx = 0) {
  const x = 1.5 * PX, y = 1.5 * PX, cx = x + w / 2, half = 4 * PX;
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
  c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r);
  c.lineTo(cx + half, y + h); c.lineTo(cx + tipDx, y + h + tail); c.lineTo(cx - half, y + h);
  c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r);
  c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r);
  c.closePath();
}
function paperCue(mark, lift = 0) {
  const w = 28 * PX, h = 19 * PX, r = 7 * PX, tail = 6 * PX, pad = 1.5 * PX;
  return {
    size: [w + pad * 2, h + tail + pad * 2], pivot: [pad + w / 2, pad + h + tail + lift * PX],
    screen: [28, 25], shadow: null,
    draw(ctx) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      bubblePath(ctx, w, h, r, tail);
      ctx.fillStyle = PAPER; ctx.fill();
      ctx.strokeStyle = PINK; ctx.lineWidth = 2 * PX; ctx.stroke();
      const cx = pad + w / 2, cy = pad + h / 2;
      if (mark === 'talk') {
        ctx.fillStyle = PINK;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(cx + i * 6 * PX, cy, 1.7 * PX, 0, Math.PI * 2); ctx.fill(); }
        return;
      }
      if (mark !== 'camera') {
        ctx.translate(cx, cy); ctx.scale(PX, PX);
        emoteMark(ctx, mark);
        return;
      }
      // a one-line camera: body with the viewfinder hump, a round lens
      const cw = 14 * PX, ch = cw * 0.64, x = cx - cw / 2, y = cy - ch / 2 + cw * 0.06, rr2 = cw * 0.14;
      const hx = cx - cw * 0.2, hw = cw * 0.34, hh = cw * 0.14;
      ctx.lineWidth = 1.75 * PX;
      ctx.beginPath();
      ctx.moveTo(x + rr2, y); ctx.lineTo(hx, y); ctx.lineTo(hx + hw * 0.18, y - hh); ctx.lineTo(hx + hw * 0.82, y - hh); ctx.lineTo(hx + hw, y);
      ctx.lineTo(x + cw - rr2, y); ctx.arcTo(x + cw, y, x + cw, y + rr2, rr2);
      ctx.lineTo(x + cw, y + ch - rr2); ctx.arcTo(x + cw, y + ch, x + cw - rr2, y + ch, rr2);
      ctx.lineTo(x + rr2, y + ch); ctx.arcTo(x, y + ch, x, y + ch - rr2, rr2);
      ctx.lineTo(x, y + rr2); ctx.arcTo(x, y, x + rr2, y, rr2);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, y + ch / 2, cw * 0.2, 0, Math.PI * 2); ctx.stroke();
    },
  };
}
function emoteMark(ctx, mark) {
  ctx.lineWidth = 2.5;
  ctx.fillStyle = PINK;
  if (mark === '!' || mark === '?') {
    if (mark === '!') {
      ctx.fillStyle = '#BD352F';
      rr(ctx, -1.8, -7, 3.6, 8.5, 1.8); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-3.6, -3.4);
      ctx.bezierCurveTo(-3.2, -7.8, 3.7, -7.5, 3.7, -3.6);
      ctx.bezierCurveTo(3.7, -0.8, 0, -1.1, 0, 1); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 5.2, 1.7, 0, Math.PI * 2); ctx.fill();
  } else if (mark === 'heart') {
    ctx.fillStyle = '#CE3857';
    ctx.beginPath(); ctx.moveTo(0, 6.7);
    ctx.bezierCurveTo(-15, -2, -5.5, -10.5, 0, -4);
    ctx.bezierCurveTo(5.5, -10.5, 15, -2, 0, 6.7); ctx.fill();
  } else if (mark === 'shiver') {
    ctx.strokeStyle = '#136B90'; ctx.lineWidth = 2.1;
    for (const x of [-6, 0, 6]) {
      ctx.beginPath(); ctx.moveTo(x + 1.5, -5.5); ctx.lineTo(x - 1.5, -1);
      ctx.lineTo(x + 1.5, 1); ctx.lineTo(x - 1.5, 5.5); ctx.stroke();
    }
  } else if (mark === 'music') {
    ctx.beginPath(); ctx.moveTo(-3, 4.5); ctx.lineTo(-3, -4);
    ctx.lineTo(6, -6); ctx.lineTo(6, 2.5); ctx.stroke();
    for (const x of [-5, 4]) {
      ctx.beginPath(); ctx.ellipse(x, x < 0 ? 4.5 : 2.5, 3.3, 2.4, -0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}
registerCue('prompt', paperCue('talk'));
registerCue('prompt_photo', paperCue('camera'));
// The emote anchor is the top of the unpadded cell. Clear the cap and its bill.
for (const mark of ['!', '?', 'heart', 'camera', 'shiver', 'music']) registerCue('emote:' + mark, paperCue(mark, 13));

// ── loose sign (cue 'sign'; §4: 54×45 shaped board with a bolt) ──
registerCue('sign', {
  size: [60, 56], pivot: [30, 54],
  shadow: null,
  draw(ctx) {
    T(ctx, 0, 30, 54);
    // two posts, the board between them
    for (const x of [-18, 14]) rimFill(ctx, (c) => rr(c, x, -32, 5, 32, 1.5), cylGrad(ctx, x, x + 5, MAT.timber), edgeOf(MAT.timber[2]), 0.8, 0);
    const board = (c) => { c.beginPath(); c.moveTo(-27, -48); c.lineTo(23, -48); c.quadraticCurveTo(27, -48, 27, -44); c.lineTo(27, -26); c.quadraticCurveTo(27, -22, 23, -22); c.lineTo(-23, -22); c.quadraticCurveTo(-27, -22, -27, -26); c.closePath(); };
    rimFill(ctx, board, formGrad(ctx, -27, -48, 27, -22, MAT.timber), edgeOf(MAT.timber[2]), 1.2, 1.6);
    // the top bevel, two grain arcs, a painted inset panel with carved lines
    ctx.fillStyle = rgba(MAT.timber[0], 0.8); ctx.fillRect(-25, -47.5, 48, 2.5);
    ctx.strokeStyle = rgba(MAT.timber[2], 0.4); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-24, -28); ctx.quadraticCurveTo(-4, -30, 16, -27); ctx.stroke();
    ctx.fillStyle = '#F6EBD8'; rr(ctx, -21, -43, 42, 15, 2); ctx.fill();
    ctx.fillStyle = 'rgba(52,79,104,0.65)'; ctx.fillRect(-16, -39, 24, 2); ctx.fillRect(-16, -34, 18, 2);
    ctx.fillStyle = '#D24C45'; ctx.beginPath(); ctx.moveTo(12, -40.5); ctx.lineTo(17, -36); ctx.lineTo(12, -31.5); ctx.closePath(); ctx.fill(); // broad arrow
    ctx.fillStyle = MAT.steel[1]; for (const x of [-23, 21]) { ctx.beginPath(); ctx.arc(x, -35, 1.6, 0, Math.PI * 2); ctx.fill(); }
  },
});

// ═══ PRODUCTION (C1): every remaining object code except BOAT / YACHT (C2) ═══

// ── fence (§4: posts 9×36, bevel caps, two 6 A rails joined to neighbours) ──
// kind = material × 16 + neighbour bits (1 left, 2 right, 4 up, 8 down), so a
// run joins and a lone end stops at its post. Materials: 0 split-rail timber
// (Canada, Alps), 1 wrought iron (France, Benelux, New York), 2 whitewashed
// wall with a tile coping (Iberia), 3 whitewash with a blue foot (Morocco).
const FENCE_MAT = (w) => (w.region === 'france' || w.region === 'benelux' || w.region === 'newyork' ? 1 : w.region === 'iberia' ? 2 : w.region === 'morocco' ? 3 : 0);
function fenceKind(w) {
  const W = w.world, isF = (dx, dy) => !!(W && W.objectAt && W.objectAt(w.x + dx, w.y + dy) === O.FENCE);
  const bits = (isF(-1, 0) ? 1 : 0) + (isF(1, 0) ? 2 : 0) + (isF(0, -1) ? 4 : 0) + (isF(0, 1) ? 8 : 0);
  // a tile with no fence neighbours reads as a short run through its tile, so kind 0
  // (which the renderer passes as no kind at all) never has to mean anything else
  return FENCE_MAT(w) * 16 + (bits || 3);
}
const IRON = ['#5E6E7C', '#2E3A46', '#161E28'];
const WASH = ['#FFFDF6', '#EEE6D8', '#B9AE9E'];
function fenceDraw(ctx, a) {
  const k = a.kind || 3; // kind 0 / none: a timber run through the tile (fenceKind never returns 0)
  const mat = k >> 4, L = !!(k & 1), R = !!(k & 2), U = !!(k & 4);
  const base = -10; // post foot, a little above the tile's bottom edge
  const x0 = L ? -33 : 0, x1 = R ? 33 : 0;
  if (mat === 2 || mat === 3) { // low whitewashed wall, 26 high, 10 deep
    const h = 26, d = 10, top = base - h;
    const xa = L ? -33 : -9, xb = R ? 33 : 9;
    if (U) { // the wall running north: only its coping and slim lit side show from above
      ctx.fillStyle = WASH[2]; ctx.fillRect(6, top - 64, 3, 64);
      ctx.fillStyle = mat === 2 ? MAT.terracotta[1] : WASH[0]; ctx.fillRect(-6, top - d - 56, 12, 58);
      ctx.fillStyle = mat === 2 ? MAT.terracotta[0] : 'rgba(203,233,255,0.3)'; ctx.fillRect(-6, top - d - 56, 4, 58);
      if (mat === 2) { ctx.fillStyle = rgba(MAT.terracotta[2], 0.6); for (let y = top - d - 54; y < top; y += 7) ctx.fillRect(-6, y, 12, 1.2); }
    }
    ctx.fillStyle = formGrad(ctx, xa, top, xb, base, WASH); ctx.fillRect(xa, top, xb - xa, h);
    ctx.fillStyle = rgba(OCC, 0.12); ctx.fillRect(xa, top, xb - xa, 3);
    if (!R) { ctx.fillStyle = WASH[2]; ctx.beginPath(); ctx.moveTo(xb, top); ctx.lineTo(xb + 4, top - 3); ctx.lineTo(xb + 4, base - 3); ctx.lineTo(xb, base); ctx.closePath(); ctx.fill(); }
    // coping: terracotta half-round tiles (Iberia) or a plain lime cap (Morocco)
    if (mat === 2) {
      ctx.fillStyle = MAT.terracotta[2]; ctx.fillRect(xa, top - d, xb - xa, d);
      for (let x = xa; x < xb; x += 7) { ctx.fillStyle = formGrad(ctx, x, top - d, x + 7, top, MAT.terracotta); ctx.beginPath(); ctx.ellipse(x + 3.5, top - d / 2, 3.6, d / 2 + 1, 0, 0, Math.PI * 2); ctx.fill(); }
    } else {
      ctx.fillStyle = WASH[0]; ctx.fillRect(xa, top - d, xb - xa, d);
      ctx.fillStyle = 'rgba(203,233,255,0.25)'; ctx.fillRect(xa, top - d, xb - xa, 3);
      ctx.fillStyle = '#2F78B8'; ctx.fillRect(xa, base - 6, xb - xa, 6); // a blue painted foot
      ctx.fillStyle = rgba('#1E4E80', 0.5); ctx.fillRect(xa, base - 6, xb - xa, 1.2);
    }
    // a chip of lime off the face (use)
    ctx.fillStyle = rgba('#C9B79E', 0.8); ctx.beginPath(); ctx.ellipse((xa + xb) / 2 + 5, top + 9, 2.5, 1.6, 0.3, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (mat === 1) { // wrought iron: top and bottom rails, bars with spear finials, square posts
    const rt = base - 30, rb = base - 6;
    ctx.lineCap = 'round';
    if (U) { ctx.strokeStyle = IRON[1]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, rt); ctx.lineTo(0, rt - 64); ctx.moveTo(2, rb); ctx.lineTo(2, rb - 64); ctx.stroke(); }
    ctx.strokeStyle = IRON[1]; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = Math.ceil((x0 - 1) / 6) * 6; x <= x1 + 0.1; x += 6) { if (Math.abs(x) < 3) continue; ctx.moveTo(x, rb + 4); ctx.lineTo(x, rt - 4); }
    ctx.stroke();
    ctx.fillStyle = IRON[0];
    for (let x = Math.ceil((x0 - 1) / 6) * 6; x <= x1 + 0.1; x += 6) { if (Math.abs(x) < 3) continue; ctx.beginPath(); ctx.moveTo(x - 1.6, rt - 3); ctx.lineTo(x, rt - 7.5); ctx.lineTo(x + 1.6, rt - 3); ctx.closePath(); ctx.fill(); }
    if (x1 > x0) { ctx.fillStyle = IRON[1]; ctx.fillRect(x0, rt - 1, x1 - x0, 3); ctx.fillRect(x0, rb - 1, x1 - x0, 3); ctx.fillStyle = IRON[0]; ctx.fillRect(x0, rt - 1, x1 - x0, 1); }
    rimFill(ctx, (c) => rr(c, -3.5, base - 38, 7, 38, 1), cylGrad(ctx, -3.5, 3.5, IRON), edgeOf(IRON[2]), 0.8, 0);
    ctx.fillStyle = IRON[0]; ctx.beginPath(); ctx.arc(0, base - 40, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba('#8A5A44', 0.6); ctx.fillRect(-2.5, base - 8, 2, 4); // rust at the foot
    return;
  }
  // split-rail timber
  const rails = [base - 12, base - 26];
  if (U) { // two rails running north: seen from above as a pair of thin lit tops with the gap between
    ctx.fillStyle = MAT.timber[2]; ctx.fillRect(-4.5, base - 90, 2.6, 60); ctx.fillRect(2.2, base - 90, 2.6, 60);
    ctx.fillStyle = MAT.timber[0]; ctx.fillRect(-4.5, base - 90, 1.3, 60); ctx.fillRect(2.2, base - 90, 1.3, 60);
  }
  for (const ry of rails) if (x1 > x0) {
    rimFill(ctx, (c) => { c.beginPath(); c.moveTo(x0, ry - 3); c.quadraticCurveTo((x0 + x1) / 2, ry - 4, x1, ry - 3); c.lineTo(x1, ry + 3); c.quadraticCurveTo((x0 + x1) / 2, ry + 2, x0, ry + 3); c.closePath(); },
      formGrad(ctx, 0, ry - 3, 0, ry + 3, MAT.timber), edgeOf(MAT.timber[2]), 0, 1.2);
    ctx.strokeStyle = rgba(MAT.timber[2], 0.35); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0 + 4, ry); ctx.quadraticCurveTo((x0 + x1) / 2, ry - 1, x1 - 6, ry + 0.5); ctx.stroke();
  }
  const post = (c) => { c.beginPath(); c.moveTo(-4.5, base); c.lineTo(-4.5, base - 33); c.lineTo(0, base - 37); c.lineTo(4.5, base - 33); c.lineTo(4.5, base); c.closePath(); };
  rimFill(ctx, post, cylGrad(ctx, -4.5, 4.5, MAT.timber), edgeOf(MAT.timber[2]), 1, 0);
  ctx.fillStyle = MAT.timber[0]; ctx.beginPath(); ctx.moveTo(-4.5, base - 33); ctx.lineTo(0, base - 37); ctx.lineTo(0.5, base - 33.5); ctx.closePath(); ctx.fill(); // lit bevel
  ctx.fillStyle = rgba(OCC, 0.35); for (const ry of rails) ctx.fillRect(-4.5, ry + 3, 9, 2); // rail shade on the post
  ctx.fillStyle = rgba('#7E8E6A', 0.5); ctx.fillRect(-4.5, base - 5, 9, 5); // damp, greened foot
}
const FENCE_KINDS = [3, 0, 1, 2, 7, 15, 16 + 3, 16, 32 + 3, 32 + 4, 48 + 3, 48 + 6];
registerObject(O.FENCE, {
  size: [72, 120], pivot: [36, 116], kinds: FENCE_KINDS, kind: fenceKind,
  shadow: { contact: null, cast: true },
  draw(ctx, a) { T(ctx, 0, 36, 116); fenceDraw(ctx, a); },
});

// ── barrel: staves, two iron hoops, a lid ellipse (40 %) ──
registerObject(O.BARREL, {
  size: [44, 52], pivot: [22, 48],
  shadow: { contact: [15, 4], cast: true },
  draw(ctx) {
    T(ctx, 0, 22, 48);
    const body = (c) => { c.beginPath(); c.moveTo(-14, -40); c.quadraticCurveTo(-18.5, -20, -14, -1); c.quadraticCurveTo(0, 2, 14, -1); c.quadraticCurveTo(18.5, -20, 14, -40); c.closePath(); };
    rimFill(ctx, body, cylGrad(ctx, -18, 18, MAT.timber), edgeOf(MAT.timber[2]));
    ctx.save(); body(ctx); ctx.clip();
    ctx.strokeStyle = rgba(MAT.timber[2], 0.45); ctx.lineWidth = 1.2;
    for (const x of [-9, -3, 3, 9]) { ctx.beginPath(); ctx.moveTo(x * 0.85, -40); ctx.quadraticCurveTo(x * 1.2, -20, x * 0.85, 0); ctx.stroke(); }
    for (const y of [-33, -8]) { ctx.fillStyle = cylGrad(ctx, -18, 18, IRON); ctx.fillRect(-20, y, 40, 3.5); }
    ctx.restore();
    ctx.fillStyle = MAT.timber[2]; ctx.beginPath(); ctx.ellipse(0, -40, 14, 5.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -12, -45, 12, -35, MAT.timber); ctx.beginPath(); ctx.ellipse(0, -40.5, 12.2, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(MAT.timber[2], 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-10, -41.5); ctx.lineTo(10, -41.5); ctx.moveTo(-11, -39); ctx.lineTo(11, -39); ctx.stroke();
  },
});

// ── crate: a slatted box, top plane, a stencilled mark, one split board ──
registerObject(O.CRATE, {
  size: [56, 56], pivot: [26, 52],
  shadow: { contact: [20, 5], cast: true },
  draw(ctx) {
    T(ctx, 0, 26, 52);
    const W = ['#F2C88C', '#C48A52', '#7A4C36'];
    box(ctx, -20, 0, 40, 34, 13, W, { ret: 6, radius: 1.5 });
    ctx.strokeStyle = rgba(W[2], 0.6); ctx.lineWidth = 1.5;
    ctx.beginPath(); for (const y of [-23, -12]) { ctx.moveTo(-20, y); ctx.lineTo(20, y); } ctx.stroke();
    ctx.fillStyle = mix(W[1], W[2], 0.25); ctx.fillRect(-20, -34, 4, 34); ctx.fillRect(16, -34, 4, 34);
    ctx.strokeStyle = mix(W[1], W[2], 0.35); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-17, -2); ctx.lineTo(17, -32); ctx.stroke();
    ctx.strokeStyle = rgba('#344F68', 0.55); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(-6, -20, 4, 0, Math.PI * 2); ctx.moveTo(4, -24); ctx.lineTo(10, -24); ctx.moveTo(4, -19); ctx.lineTo(9, -19); ctx.stroke();
    ctx.strokeStyle = W[2]; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12, -46); ctx.lineTo(-4, -44); ctx.lineTo(2, -46.5); ctx.stroke(); // a split in the lid board
  },
});

// ── traffic cone (the lying detour): orange, a broad white band, a square foot ──
registerObject(O.CONE, {
  size: [44, 52], pivot: [22, 48],
  shadow: { contact: [14, 4], cast: true },
  draw(ctx) {
    T(ctx, 0, 22, 48);
    const O_ = ['#FFAA66', '#F07828', '#A94A1C'];
    ctx.fillStyle = O_[2]; ctx.beginPath(); ctx.moveTo(-16, -1); ctx.lineTo(16, -1); ctx.lineTo(19, -4); ctx.lineTo(19, -8); ctx.lineTo(-13, -8); ctx.lineTo(-16, -5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -16, -9, 16, -1, O_); rr(ctx, -16, -8, 32, 6, 1.5); ctx.fill();
    ctx.fillStyle = mix(O_[0], '#FFFFFF', 0.2); ctx.fillRect(-15, -9, 30, 2);
    const body = (c) => { c.beginPath(); c.moveTo(-11, -8); c.lineTo(-3, -42); c.quadraticCurveTo(0, -44, 3, -42); c.lineTo(11, -8); c.closePath(); };
    rimFill(ctx, body, cylGrad(ctx, -11, 11, O_), edgeOf(O_[2]));
    ctx.save(); body(ctx); ctx.clip();
    ctx.fillStyle = cylGrad(ctx, -11, 11, ['#FFFFFF', '#EEF0F2', '#B8BEC8']); ctx.fillRect(-12, -30, 24, 8);
    ctx.fillStyle = rgba('#5A4A40', 0.3); ctx.fillRect(-3, -18, 6, 2); // a scuff from the road
    ctx.restore();
  },
});

// ── red tape cordon (Min-Cut clears it): two posts, a sagging striped tape, a DENIED tag ──
registerObject(O.REDTAPE, {
  size: [72, 60], pivot: [36, 56],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 36, 56);
    const post = (x) => {
      ctx.fillStyle = cylGrad(ctx, x - 9, x + 9, IRON); ctx.beginPath(); ctx.ellipse(x, -3, 9, 3.6, 0, 0, Math.PI * 2); ctx.fill();
      rimFill(ctx, (c) => rr(c, x - 2.5, -42, 5, 40, 2), cylGrad(ctx, x - 2.5, x + 2.5, MAT.metal), edgeOf(MAT.metal[2]), 0.8, 0);
      ctx.fillStyle = MAT.brass[1]; ctx.beginPath(); ctx.ellipse(x, -42, 3.6, 2, 0, 0, Math.PI * 2); ctx.fill();
    };
    post(-28); post(28);
    // the tape: a sagging ribbon, red and cream bands along its length
    const tape = (c) => { c.beginPath(); c.moveTo(-26, -38); c.quadraticCurveTo(0, -27, 26, -38); c.lineTo(26, -32); c.quadraticCurveTo(0, -21, -26, -32); c.closePath(); };
    ctx.save(); tape(ctx); ctx.clip();
    ctx.fillStyle = '#F6EEDC'; ctx.fillRect(-30, -42, 60, 24);
    ctx.fillStyle = '#D9363E';
    for (let x = -34; x < 30; x += 10) { ctx.beginPath(); ctx.moveTo(x, -18); ctx.lineTo(x + 5, -18); ctx.lineTo(x + 13, -42); ctx.lineTo(x + 8, -42); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = rgba(OCC, 0.18); ctx.fillRect(-30, -29, 60, 12);
    ctx.restore();
    // the hanging DENIED tag
    ctx.save(); ctx.translate(4, -27); ctx.rotate(0.12);
    ctx.strokeStyle = '#7A6A5C'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 4); ctx.stroke();
    rimFill(ctx, (c) => rr(c, -9, 4, 18, 11, 1.5), '#FFFDF2', edgeOf('#C9C3B6'), 0.6, 0.8);
    ctx.strokeStyle = '#C4303A'; ctx.lineWidth = 1.6; ctx.strokeRect(-7, 6, 14, 7);
    ctx.fillStyle = '#C4303A'; ctx.fillRect(-5, 8.6, 10, 1.6);
    ctx.restore();
  },
});

// ── ferry-pass turnstile (§5 Atlantic: a brass turnstile): steel pedestal, brass arms, a pass reader ──
registerObject(O.TURNSTILE, {
  size: [72, 72], pivot: [36, 66],
  shadow: { contact: [22, 5], cast: true },
  draw(ctx) {
    T(ctx, 0, 36, 66);
    box(ctx, -12, 0, 24, 40, 10, MAT.metal, { ret: 5, radius: 3 });
    ctx.fillStyle = '#1E2A36'; rr(ctx, -8, -36, 16, 10, 1.5); ctx.fill();
    ctx.fillStyle = '#4FB7C4'; rr(ctx, -6, -34, 12, 6, 1); ctx.fill(); // the pass reader, dimly lit
    ctx.fillStyle = '#D9363E'; ctx.beginPath(); ctx.arc(5, -24, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(-12, -4, 24, 4);
    // three brass arms from the hub: one straight across the way, two angled back
    const hub = [10, -26];
    ctx.lineCap = 'round';
    for (const [dx, dy, w, c] of [[16, -9, 4, MAT.brass[2]], [8, 8, 4.5, MAT.brass[1]], [26, 1, 5, MAT.brass[1]]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(hub[0], hub[1]); ctx.lineTo(hub[0] + dx, hub[1] + dy); ctx.stroke();
      ctx.strokeStyle = rgba(MAT.brass[0], 0.9); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hub[0], hub[1] - 1.4); ctx.lineTo(hub[0] + dx, hub[1] + dy - 1.4); ctx.stroke();
    }
    ctx.fillStyle = formGrad(ctx, 6, -30, 14, -22, MAT.brass); ctx.beginPath(); ctx.arc(hub[0], hub[1], 4.6, 0, Math.PI * 2); ctx.fill();
  },
  emissive(ctx) { T(ctx, 0, 36, 66); ctx.fillStyle = 'rgba(110,220,230,0.8)'; rr(ctx, -6, -34, 12, 6, 1); ctx.fill(); },
});

// ── the false lantern (Halifax fog, §4: hooked hanger, no beam) ──
function lanternGlass(c) { c.beginPath(); c.moveTo(14, -86); c.lineTo(26, -86); c.lineTo(28, -72); c.lineTo(12, -72); c.closePath(); }
registerObject(O.LANTERN, {
  size: [60, 132], pivot: [18, 128],
  shadow: { contact: [10, 3], cast: true },
  draw(ctx) {
    T(ctx, 0, 18, 128);
    const W = ['#C9A27A', '#7E5A40', '#4A3430'];
    ctx.fillStyle = formGrad(ctx, -10, -6, 10, 0, MAT.stone); ctx.beginPath(); ctx.ellipse(0, -2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
    rimFill(ctx, (c) => { c.beginPath(); c.moveTo(-4.5, -2); c.lineTo(-3.5, -116); c.lineTo(3.5, -116); c.lineTo(4.5, -2); c.closePath(); }, cylGrad(ctx, -4.5, 4.5, W), edgeOf(W[2]), 1, 0);
    ctx.strokeStyle = rgba(W[2], 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-1, -110); ctx.lineTo(-1.5, -10); ctx.stroke();
    // crossarm and brace, then the hooked hanger
    rimFill(ctx, (c) => rr(c, -4, -118, 40, 5, 1), formGrad(ctx, 0, -118, 0, -113, W), edgeOf(W[2]), 0, 1);
    ctx.strokeStyle = W[1]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(2, -100); ctx.lineTo(16, -114); ctx.stroke();
    ctx.strokeStyle = IRON[1]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(20, -113); ctx.lineTo(20, -100); ctx.arc(20, -96, 3.5, -Math.PI / 2, Math.PI / 2, true); ctx.stroke();
    // a ship's lantern: cap, glass with two ribs, base
    ctx.fillStyle = IRON[1]; ctx.beginPath(); ctx.moveTo(11, -86); ctx.lineTo(20, -93); ctx.lineTo(29, -86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = IRON[0]; ctx.beginPath(); ctx.moveTo(11, -86); ctx.lineTo(20, -93); ctx.lineTo(19, -86); ctx.closePath(); ctx.fill();
    ctx.fillStyle = formGrad(ctx, 0, -86, 0, -72, MAT.glass, 0.34); lanternGlass(ctx); ctx.fill();
    ctx.strokeStyle = IRON[1]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(17, -86); ctx.lineTo(16.5, -72); ctx.moveTo(23, -86); ctx.lineTo(23.5, -72); ctx.stroke();
    ctx.fillStyle = IRON[1]; rr(ctx, 11, -72, 18, 4, 1); ctx.fill();
  },
  emissive(ctx) {
    T(ctx, 0, 18, 128);
    ctx.fillStyle = formGrad(ctx, 0, -86, 0, -72, ['#FFF2B0', '#FFD45C', '#FF9A3A']); lanternGlass(ctx); ctx.fill();
    ctx.strokeStyle = 'rgba(22,30,40,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(17, -86); ctx.lineTo(16.5, -72); ctx.moveTo(23, -86); ctx.lineTo(23.5, -72); ctx.stroke();
  },
});

// ── the roadside moose statue (§6: stays still): painted fibreglass on a stone plinth ──
registerObject(O.MOOSE, {
  size: [96, 124], pivot: [48, 120],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 48, 120);
    box(ctx, -34, 0, 68, 14, 14, MAT.stone, { ret: 6, radius: 2 });
    ctx.fillStyle = formGrad(ctx, -10, -11, 10, -4, MAT.brass); rr(ctx, -10, -11, 20, 7, 1); ctx.fill();
    ctx.fillStyle = rgba(MAT.brass[2], 0.7); ctx.fillRect(-7, -8.5, 14, 1); ctx.fillRect(-7, -6.5, 10, 1);
    const fur = ['#9A6A48', '#6A4024', '#3E2618'];
    const y0 = -28;
    // far legs, body, near legs (pale stockings), the hump, then neck, head, dewlap, antlers
    ctx.lineCap = 'round';
    const leg = (x, far) => { ctx.strokeStyle = far ? fur[2] : fur[1]; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y0 - 30); ctx.lineTo(x + 1, y0 + 4); ctx.stroke(); ctx.strokeStyle = far ? '#8E7A64' : '#C4AA88'; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(x + 1, y0 - 4); ctx.lineTo(x + 1, y0 + 6); ctx.stroke(); };
    leg(-6, true); leg(24, true);
    const body = (c) => { c.beginPath(); c.moveTo(-16, -66); c.quadraticCurveTo(-10, -84, 4, -78); c.quadraticCurveTo(22, -74, 30, -66); c.quadraticCurveTo(34, -52, 28, -46); c.quadraticCurveTo(8, -42, -12, -46); c.quadraticCurveTo(-20, -52, -16, -66); c.closePath(); };
    rimFill(ctx, body, formGrad(ctx, -18, -84, 30, -44, fur), edgeOf(fur[2]));
    leg(-12, false); leg(20, false);
    const head = (c) => { c.beginPath(); c.moveTo(-14, -72); c.quadraticCurveTo(-24, -80, -30, -74); c.quadraticCurveTo(-42, -68, -40, -58); c.quadraticCurveTo(-36, -54, -30, -58); c.quadraticCurveTo(-22, -60, -14, -56); c.closePath(); };
    rimFill(ctx, head, formGrad(ctx, -40, -80, -14, -56, fur), edgeOf(fur[2]));
    ctx.fillStyle = fur[2]; ctx.beginPath(); ctx.moveTo(-24, -58); ctx.quadraticCurveTo(-26, -48, -22, -44); ctx.quadraticCurveTo(-20, -50, -18, -57); ctx.closePath(); ctx.fill(); // the dewlap bell
    ctx.fillStyle = '#1A1418'; ctx.beginPath(); ctx.ellipse(-27, -70, 1.6, 1.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fur[2]; ctx.beginPath(); ctx.ellipse(-38, -62, 1.4, 1, 0.4, 0, Math.PI * 2); ctx.fill();
    // broad palmate antlers, lit on top
    const ant = ['#F2E2BE', '#D8C49A', '#9A855E'];
    for (const [sx, k] of [[-1, 0], [1, 1]]) {
      const ax = -22 + sx * 3, ay = -77;
      const palmA = (c) => { c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(ax + sx * 6 - 4, ay - 6, ax + sx * 14 - 6, ay - 10); for (let i = 0; i < 4; i++) { const tx = ax + sx * (12 - i * 3) - 6 + i * (sx > 0 ? 3 : -2), ty = ay - 12 - i * 2.4; c.lineTo(tx + sx * 3, ty - 4); c.lineTo(tx + sx * 1, ty); } c.quadraticCurveTo(ax + sx * 2 - 3, ay - 8, ax + 2, ay - 2); c.closePath(); };
      rimFill(ctx, palmA, formGrad(ctx, ax - 16, ay - 24, ax + 16, ay, k ? [ant[1], ant[1], ant[2]] : ant), edgeOf(ant[2]), 0.6, 0.8);
    }
    ctx.fillStyle = rgba('#FFFFFF', 0.12); ctx.fillRect(-12, -80, 26, 3); // bird-white on the back (use)
  },
});

// ── Victoria's harbour whale: an orca surfacing, curved dorsal, white eye patch, broken reflection ──
registerObject(O.WHALE, {
  size: [100, 64], pivot: [50, 58], variants: 2,
  shadow: null,
  draw(ctx, a) {
    T(ctx, 0, 50, 58);
    if (a.variant) ctx.scale(-1, 1);
    const blk = ['#4A5A72', '#1E2838', '#0E141E'];
    // broken reflection under it first
    ctx.fillStyle = 'rgba(14,20,30,0.18)';
    for (const [x, w, y] of [[-30, 26, 2], [2, 22, 3], [-14, 18, 6], [16, 12, 7]]) { ctx.beginPath(); ctx.ellipse(x + w / 2, y, w / 2, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
    const back = (c) => { c.beginPath(); c.moveTo(-40, -2); c.quadraticCurveTo(-30, -18, -6, -20); c.quadraticCurveTo(22, -22, 40, -6); c.lineTo(40, -2); c.closePath(); };
    rimFill(ctx, back, formGrad(ctx, -30, -22, 30, -2, blk), edgeOf(blk[2]), 1, 1);
    // curved dorsal fin
    const fin = (c) => { c.beginPath(); c.moveTo(-2, -19); c.quadraticCurveTo(-2, -36, 6, -52); c.quadraticCurveTo(10, -40, 16, -20); c.closePath(); };
    rimFill(ctx, fin, formGrad(ctx, -2, -52, 16, -19, blk), edgeOf(blk[2]), 1, 0.6);
    ctx.save(); back(ctx); ctx.clip();
    ctx.fillStyle = '#F2F4F6'; ctx.beginPath(); ctx.ellipse(-24, -12, 7, 2.8, -0.25, 0, Math.PI * 2); ctx.fill(); // white eye patch
    ctx.fillStyle = '#C9CED6'; ctx.beginPath(); ctx.ellipse(14, -17, 9, 2.4, 0.1, 0, Math.PI * 2); ctx.fill(); // grey saddle
    ctx.restore();
    // the waterline: a broken foam rim where it breaks the surface
    ctx.fillStyle = 'rgba(255,253,242,0.85)';
    for (const [x, w] of [[-42, 12], [-26, 16], [-6, 10], [10, 18], [32, 10]]) { ctx.beginPath(); ctx.ellipse(x + w / 2, -1.5, w / 2, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
  },
});

// ── Hopewell sea stack (flowerpot rock): red sandstone, undercut at the tide line, trees on top ──
registerObject(O.SEASTACK, {
  size: [80, 164], pivot: [40, 156], variants: 3,
  shadow: { contact: [22, 6], cast: true },
  draw(ctx, a) {
    T(ctx, 0, 40, 156);
    const r = rng(a.variant * 19 + 7);
    const F = ['#F09A72', '#C46244', '#723E42'];
    const s = 0.9 + a.variant * 0.06;
    const stack = (c) => {
      c.beginPath(); c.moveTo(-12, 0);
      c.quadraticCurveTo(-10 * s, -18, -16 * s, -30);                   // the tide-worn waist
      c.quadraticCurveTo(-28 * s, -56, -24 * s, -90 * s);
      c.quadraticCurveTo(-22 * s, -100 * s, -10, -102 * s);
      c.lineTo(14, -103 * s); c.quadraticCurveTo(26 * s, -100 * s, 26 * s, -86 * s);
      c.quadraticCurveTo(30 * s, -54, 16 * s, -30);
      c.quadraticCurveTo(10 * s, -16, 12, 0);
      c.quadraticCurveTo(0, 3, -12, 0); c.closePath();
    };
    rimFill(ctx, stack, formGrad(ctx, -26, -100, 26, -10, F), edgeOf(F[2]), 1.5, 1);
    ctx.save(); stack(ctx); ctx.clip();
    ctx.strokeStyle = rgba(F[2], 0.35); ctx.lineWidth = 1.5; // bedding planes
    for (let y = -94; y < -8; y += 9 + r() * 5) { ctx.beginPath(); ctx.moveTo(-30, y); ctx.quadraticCurveTo(0, y + (r() - 0.5) * 4, 30, y - 1); ctx.stroke(); }
    ctx.fillStyle = rgba('#5A2E38', 0.55); ctx.fillRect(-30, -30, 60, 30); // the dark undercut, wet below the tide line
    ctx.fillStyle = rgba('#3C5A4E', 0.35); ctx.fillRect(-30, -12, 60, 12); // weed at the foot
    ctx.fillStyle = rgba(F[0], 0.55); ctx.beginPath(); ctx.ellipse(-14, -70, 6, 18, 0.1, 0, Math.PI * 2); ctx.fill(); // lit flank
    ctx.restore();
    // spruce and shrubs on the cap
    ctx.save(); ctx.translate(2, -100 * s);
    for (const [x, sc] of [[-12, 0.24], [6, 0.3], [16, 0.2]]) { ctx.save(); ctx.translate(x, 2); conifer(ctx, a.variant * 7 + x, CONIFER.spruce, { scale: sc, trunk: sc }); ctx.restore(); }
    ctx.fillStyle = formGrad(ctx, -24, -8, 24, 4, ['#9FD07A', '#4F9A56', '#1F5E4E']);
    ctx.beginPath(); ctx.ellipse(0, 0, 26 * s, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
});

// ── Amsterdam omafiets (§4: negative space between tubes, rack, two thin tyres) with a tulip crate ──
registerObject(O.BIKE, {
  size: [92, 64], pivot: [46, 58], variants: 2,
  shadow: { contact: [34, 4], cast: true },
  draw(ctx, a) {
    T(ctx, 0, 46, 58);
    if (a.variant) ctx.scale(-1, 1);
    const frame = a.variant ? '#2E4E7A' : '#1F6A5A', fr2 = mix(frame, '#FFFFFF', 0.3);
    const wheel = (x) => {
      ctx.strokeStyle = '#1E222A'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, -15, 14.5, 14.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#9AA4AE'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, -15, 12, 12, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(200,206,214,0.6)'; ctx.lineWidth = 0.7; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI; ctx.moveTo(x - Math.cos(t) * 12, -15 - Math.sin(t) * 12); ctx.lineTo(x + Math.cos(t) * 12, -15 + Math.sin(t) * 12); }
      ctx.stroke();
      ctx.fillStyle = '#5A6470'; ctx.beginPath(); ctx.arc(x, -15, 2, 0, Math.PI * 2); ctx.fill();
    };
    wheel(-26); wheel(26);
    // mudguards
    ctx.strokeStyle = frame; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(-26, -15, 17, Math.PI * 1.05, Math.PI * 1.75); ctx.moveTo(26 + 17 * Math.cos(Math.PI * 1.3), -15 + 17 * Math.sin(Math.PI * 1.3)); ctx.arc(26, -15, 17, Math.PI * 1.3, Math.PI * 1.95); ctx.stroke();
    // step-through frame: a swooping down tube, seat tube, stays, fork, rear rack
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = frame; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(18, -44); ctx.quadraticCurveTo(0, -12, -6, -15); ctx.lineTo(-12, -40); ctx.moveTo(-6, -15); ctx.lineTo(-26, -15); ctx.lineTo(-12, -38); ctx.moveTo(18, -44); ctx.lineTo(26, -15); ctx.stroke();
    ctx.strokeStyle = fr2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(17, -45); ctx.quadraticCurveTo(-1, -14, -7, -17); ctx.stroke();
    ctx.strokeStyle = '#3A4450'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -38); ctx.lineTo(-38, -36); ctx.moveTo(-38, -36); ctx.lineTo(-32, -22); ctx.stroke(); // rack
    // chain guard, chainring, saddle, bars
    ctx.fillStyle = mix(frame, INK, 0.3); rr(ctx, -26, -19, 22, 6, 3); ctx.fill();
    ctx.fillStyle = '#8A949E'; ctx.beginPath(); ctx.arc(-6, -15, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4A3024'; ctx.beginPath(); ctx.ellipse(-12, -42, 7, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2A2E36'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(18, -44); ctx.lineTo(16, -52); ctx.quadraticCurveTo(10, -56, 6, -52); ctx.stroke();
    // a wicker crate on the front with tulips (red, yellow, pink)
    const W = ['#E8C890', '#BE8E54', '#7A5534'];
    box(ctx, 20, -38, 20, 12, 6, W, { ret: 3, radius: 1.5 });
    ctx.strokeStyle = rgba(W[2], 0.5); ctx.lineWidth = 0.8; ctx.beginPath(); for (let x = 24; x < 40; x += 4) { ctx.moveTo(x, -50); ctx.lineTo(x, -38); } ctx.stroke();
    for (const [x, c] of [[24, '#E83C48'], [28.5, '#F8C838'], [33, '#F070B0'], [37, '#E83C48']]) {
      ctx.strokeStyle = '#3A8A40'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, -50); ctx.lineTo(x - 0.5, -58); ctx.stroke();
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 2.4, -58); ctx.lineTo(x - 2.4, -62); ctx.lineTo(x - 1.2, -60.5); ctx.lineTo(x, -63); ctx.lineTo(x + 1.2, -60.5); ctx.lineTo(x + 2.4, -62); ctx.lineTo(x + 2.4, -58); ctx.quadraticCurveTo(x, -55.5, x - 2.4, -58); ctx.fill();
    }
  },
});

// ── Moroccan mint tea table (§4: darker elliptical return, three tiny glass feet) ──
registerObject(O.TEATABLE, {
  size: [68, 64], pivot: [34, 58],
  shadow: { contact: [22, 5], cast: true },
  draw(ctx) {
    T(ctx, 0, 34, 58);
    const W = ['#C98C5E', '#8A5A3A', '#55362C'];
    // low carved stand: three legs with a scalloped apron
    for (const x of [-18, 0, 18]) rimFill(ctx, (c) => rr(c, x - 2.5, -20, 5, 20, 1.5), cylGrad(ctx, x - 2.5, x + 2.5, W), edgeOf(W[2]), 0.6, 0);
    ctx.fillStyle = W[1]; ctx.beginPath(); ctx.moveTo(-24, -22); ctx.lineTo(24, -22); ctx.lineTo(24, -17); for (let x = 24; x > -24; x -= 8) ctx.quadraticCurveTo(x - 4, -11, x - 8, -17); ctx.closePath(); ctx.fill();
    // the brass tray: darker return, then the engraved face
    ctx.fillStyle = MAT.brass[2]; ctx.beginPath(); ctx.ellipse(0, -22, 28, 10.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -26, -34, 26, -16, MAT.brass); ctx.beginPath(); ctx.ellipse(0, -24, 27, 9.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(MAT.brass[2], 0.6); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, -24, 21, 7.2, 0, 0, Math.PI * 2); ctx.ellipse(0, -24, 9, 3, 0, 0, Math.PI * 2); ctx.stroke();
    // silver teapot: belly, lid, spout and handle
    const pot = ['#F0F4F6', '#B8C2CA', '#6E7A86'];
    rimFill(ctx, (c) => { c.beginPath(); c.moveTo(-8, -27); c.quadraticCurveTo(-11, -36, -5, -40); c.lineTo(5, -40); c.quadraticCurveTo(11, -36, 8, -27); c.closePath(); }, cylGrad(ctx, -10, 10, pot), edgeOf(pot[2]), 0.6, 0.8);
    ctx.fillStyle = cylGrad(ctx, -4, 4, pot); ctx.beginPath(); ctx.moveTo(-4, -40); ctx.quadraticCurveTo(0, -48, 4, -40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = pot[2]; ctx.beginPath(); ctx.arc(0, -48, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pot[1]; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(8, -32); ctx.quadraticCurveTo(14, -36, 17, -43); ctx.stroke();
    ctx.strokeStyle = pot[2]; ctx.beginPath(); ctx.moveTo(-8, -38); ctx.quadraticCurveTo(-14, -36, -9, -29); ctx.stroke();
    // two tea glasses with a gold band and fresh mint; tiny glass feet
    for (const x of [-18, 17]) {
      ctx.fillStyle = 'rgba(200,120,60,0.85)'; rr(ctx, x - 3, -32, 6, 7, 1.2); ctx.fill();
      ctx.fillStyle = 'rgba(215,250,250,0.55)'; rr(ctx, x - 3, -34, 6, 3, 1); ctx.fill();
      ctx.fillStyle = MAT.brass[1]; ctx.fillRect(x - 3, -30.5, 6, 1);
      ctx.fillStyle = '#3FA848'; ctx.beginPath(); ctx.ellipse(x - 0.5, -35, 2.4, 1.4, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(52,87,118,0.35)'; ctx.fillRect(x + 1.6, -33, 1, 7);
    }
    ctx.fillStyle = '#C43A3A'; ctx.beginPath(); ctx.ellipse(4, -21, 2.4, 1, 0, 0, Math.PI * 2); ctx.fill(); // a sugar loaf wrapper
  },
});

// ── Paris café table: marble top on an iron pedestal, a game of chess, espresso, croissant ──
registerObject(O.CAFE_TABLE, {
  size: [72, 72], pivot: [36, 66],
  shadow: { contact: [18, 5], cast: true },
  draw(ctx) {
    T(ctx, 0, 36, 66);
    ctx.fillStyle = IRON[1]; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-4, -3, -2, -10); ctx.lineTo(2, -10); ctx.quadraticCurveTo(4, -3, 14, 0); ctx.lineTo(10, 0.8); ctx.quadraticCurveTo(0, -2, -10, 0.8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = cylGrad(ctx, -2.5, 2.5, IRON); ctx.fillRect(-2.2, -36, 4.4, 28);
    const R = 28, cy = -40, M = ['#FFFDF6', '#ECE6DA', '#B8AE9E'];
    ctx.fillStyle = M[2]; ctx.beginPath(); ctx.ellipse(0, cy + 3, R, R * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -R, cy - 10, R, cy + 10, M); ctx.beginPath(); ctx.ellipse(0, cy, R, R * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba('#D8A0A6', 0.5); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-20, cy + 4); ctx.quadraticCurveTo(-6, cy - 2, 8, cy + 7); ctx.stroke(); // a rose vein
    // the chessboard in perspective (a squashed square), a few pieces standing
    ctx.save(); ctx.translate(-4, cy); ctx.scale(1, 0.4); ctx.rotate(0.12);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { ctx.fillStyle = (i + j) % 2 ? '#5A3A24' : '#F4E0B0'; ctx.fillRect(-12 + i * 4, -12 + j * 4, 4, 4); }
    ctx.restore();
    for (const [x, y, wht, h] of [[-10, cy - 2, true, 7], [-4, cy + 1, true, 5], [3, cy - 3, false, 8], [7, cy + 1, false, 5]]) {
      ctx.fillStyle = wht ? '#FFFDF2' : '#1E222A'; rr(ctx, x - 1.6, y - h, 3.2, h, 1.2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - h, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = wht ? '#C9C3B6' : '#3A404C'; ctx.fillRect(x + 0.4, y - h + 1, 1.2, h - 1);
    }
    // espresso cup on its saucer, a croissant
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(18, cy + 2, 6, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = cylGrad(ctx, 15, 21, ['#FFFFFF', '#EEEAE0', '#B8B0A0']); rr(ctx, 15, cy - 4, 6, 5, 1.5); ctx.fill();
    ctx.fillStyle = '#4A2A18'; ctx.beginPath(); ctx.ellipse(18, cy - 4, 2.8, 1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -24, cy + 2, -12, cy + 8, ['#F6C870', '#D9902E', '#9A5A22']);
    ctx.beginPath(); ctx.moveTo(-25, cy + 6); ctx.quadraticCurveTo(-19, cy + 1, -12, cy + 6); ctx.quadraticCurveTo(-18, cy + 9, -25, cy + 6); ctx.fill();
    ctx.strokeStyle = rgba('#9A5A22', 0.6); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-21, cy + 3.5); ctx.lineTo(-20, cy + 7); ctx.moveTo(-17, cy + 3.5); ctx.lineTo(-17, cy + 7.5); ctx.stroke();
  },
});

// ── airport baggage carousel: rubber-slat belt over a steel skirt, seamless across tiles ──
registerObject(O.CAROUSEL, {
  size: [64, 60], pivot: [32, 52], variants: 3,
  shadow: null,
  draw(ctx, a) {
    T(ctx, 0, 32, 52);
    // steel skirt with hazard dashes
    ctx.fillStyle = formGrad(ctx, 0, -18, 0, 0, MAT.metal); ctx.fillRect(-32, -18, 64, 18);
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(-32, -18, 64, 3);
    for (let x = -30; x < 32; x += 16) { ctx.fillStyle = '#F2C23E'; ctx.fillRect(x, -9, 8, 3); ctx.fillStyle = '#1E222A'; ctx.fillRect(x + 8, -9, 8, 3); }
    // the belt top plane: overlapping rubber slats
    ctx.fillStyle = '#20242C'; ctx.fillRect(-32, -42, 64, 24);
    for (let x = -32; x < 32; x += 10) { ctx.fillStyle = '#2E333C'; ctx.beginPath(); ctx.moveTo(x, -42); ctx.lineTo(x + 9, -42); ctx.quadraticCurveTo(x + 11, -30, x + 9, -18); ctx.lineTo(x, -18); ctx.quadraticCurveTo(x + 2, -30, x, -42); ctx.fill(); ctx.fillStyle = '#454C58'; ctx.fillRect(x + 1, -42, 2, 24); }
    ctx.fillStyle = formGrad(ctx, 0, -46, 0, -42, MAT.metal); ctx.fillRect(-32, -46, 64, 4); // far steel lip
    ctx.fillStyle = MAT.metal[0]; ctx.fillRect(-32, -19, 64, 1.5);
    // a bag riding the belt on two variants
    if (a.variant === 1) { box(ctx, -18, -24, 26, 14, 8, ['#5A8AD0', '#2F5A9A', '#1E3A68'], { ret: 4, radius: 2.5 }); ctx.fillStyle = '#F2C23E'; ctx.fillRect(2, -36, 4, 6); }
    if (a.variant === 2) { ctx.fillStyle = formGrad(ctx, 0, -38, 20, -24, ['#E8C08A', '#B88650', '#6E4A30']); ctx.beginPath(); ctx.ellipse(8, -30, 14, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#6E4A30'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(8, -36, 5, Math.PI, 0); ctx.stroke(); }
  },
});

// ── departures board on legs: amber rows, one DELAYED in red (emissive at night) ──
function boardRows(ctx, lit) {
  ctx.fillStyle = lit ? '#FFC24A' : '#F8B030'; ctx.fillRect(-24, -112, 30, 3);
  for (let i = 0; i < 6; i++) {
    const y = -104 + i * 7;
    ctx.fillStyle = lit ? '#FFB43C' : '#E8A028';
    ctx.fillRect(-24, y, 10, 2.6); ctx.fillRect(-11, y, 16 + (i % 3) * 3, 2.6);
    ctx.fillStyle = i === 2 ? '#FF4A42' : lit ? '#FFB43C' : '#E8A028'; ctx.fillRect(12, y, 12, 2.6);
  }
}
registerObject(O.SCREEN, {
  size: [72, 132], pivot: [36, 126],
  shadow: { contact: [22, 4], cast: true },
  draw(ctx) {
    T(ctx, 0, 36, 126);
    for (const x of [-18, 14]) { rimFill(ctx, (c) => rr(c, x, -56, 4, 54, 1.5), cylGrad(ctx, x, x + 4, MAT.metal), edgeOf(MAT.metal[2]), 0.8, 0); ctx.fillStyle = IRON[1]; rr(ctx, x - 5, -3, 14, 3, 1); ctx.fill(); }
    box(ctx, -30, -54, 60, 66, 6, ['#4A5260', '#2A2E38', '#161A22'], { ret: 5, radius: 3 });
    ctx.fillStyle = '#0B0F1A'; rr(ctx, -27, -117, 54, 60, 2); ctx.fill();
    boardRows(ctx, false);
    ctx.fillStyle = 'rgba(203,233,255,0.06)'; ctx.fillRect(-27, -117, 54, 18); // broad muted sky on the glass
  },
  emissive(ctx) { T(ctx, 0, 36, 126); boardRows(ctx, true); },
});

// ── CN Tower glass railing: steel handrail, posts, glass with the reflected sky, seamless ──
registerObject(O.RAILING, {
  size: [64, 72], pivot: [32, 64],
  shadow: null,
  draw(ctx) {
    T(ctx, 0, 32, 64);
    ctx.fillStyle = formGrad(ctx, 0, -8, 0, 0, MAT.steel); ctx.fillRect(-32, -8, 64, 8); // sill
    ctx.fillStyle = MAT.metal[0]; ctx.fillRect(-32, -8, 64, 1.5);
    // the glass: one continuous reflected sky band and a soft lower view through
    const g = ctx.createLinearGradient(0, -52, 0, -8);
    g.addColorStop(0, 'rgba(215,250,250,0.62)'); g.addColorStop(0.35, 'rgba(112,181,201,0.42)'); g.addColorStop(1, 'rgba(52,87,118,0.3)');
    ctx.fillStyle = g; ctx.fillRect(-32, -52, 64, 44);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.moveTo(-32, -40); ctx.lineTo(32, -48); ctx.lineTo(32, -42); ctx.lineTo(-32, -34); ctx.closePath(); ctx.fill();
    // handrail and a post at the left joint
    ctx.fillStyle = cylGrad(ctx, 0, 1, MAT.metal); ctx.fillStyle = formGrad(ctx, 0, -58, 0, -52, MAT.metal); rr(ctx, -32, -58, 64, 6, 3); ctx.fill();
    rimFill(ctx, (c) => rr(c, -32, -56, 5, 50, 1), cylGrad(ctx, -32, -27, MAT.metal), edgeOf(MAT.metal[2]), 0.8, 0);
    ctx.fillStyle = rgba('#344F68', 0.5); ctx.fillRect(-32, -52, 64, 1.2);
  },
});

// ── the Wreckers' hoard of lost luggage: hard case, red case, duffel, passport, camera ──
registerObject(O.LUGGAGE, {
  size: [72, 64], pivot: [36, 58], variants: 2,
  shadow: { contact: [26, 5], cast: true },
  draw(ctx, a) {
    T(ctx, 0, 36, 58);
    if (a.variant) ctx.scale(-1, 1);
    const blue = ['#6E9CD6', '#2F5A9A', '#1E3A68'], red = ['#FF8A80', '#C8383C', '#7E2228'], tan = ['#F0CC94', '#C8A060', '#7E5E3A'];
    box(ctx, -28, 0, 46, 22, 10, blue, { ret: 5, radius: 3 });
    ctx.strokeStyle = rgba(blue[2], 0.6); ctx.lineWidth = 1.2; ctx.beginPath(); for (const x of [-20, -8, 4]) { ctx.moveTo(x, -21); ctx.lineTo(x, -1); } ctx.stroke();
    ctx.fillStyle = MAT.metal[1]; ctx.fillRect(-12, -36, 10, 2.5);
    box(ctx, -22, -32, 34, 16, 8, red, { ret: 4, radius: 3 });
    ctx.fillStyle = '#F2C23E'; ctx.fillRect(-22, -42, 34, 3); // a luggage-tag band
    ctx.fillStyle = '#3A2A20'; rr(ctx, -10, -60, 10, 4, 2); ctx.fill();
    // duffel slumped on the right with its strap
    ctx.fillStyle = formGrad(ctx, 10, -26, 34, 0, tan); ctx.beginPath(); ctx.ellipse(24, -11, 13, 10, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = tan[2]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(13, -14); ctx.quadraticCurveTo(24, -30, 34, -12); ctx.stroke();
    ctx.fillStyle = rgba(tan[2], 0.5); ctx.fillRect(14, -12, 20, 1.5);
    // passport poking out, a camera on its strap
    ctx.save(); ctx.translate(-30, -24); ctx.rotate(-0.3); ctx.fillStyle = '#6A1E30'; rr(ctx, 0, 0, 8, 11, 1); ctx.fill(); ctx.fillStyle = '#F2C23E'; ctx.beginPath(); ctx.arc(4, 5, 1.6, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    rimFill(ctx, (c) => rr(c, 18, -6, 14, 9, 2), formGrad(ctx, 18, -6, 32, 3, ['#5A6270', '#2E3440', '#161A22']), '#0E1016', 0.5, 0.8);
    ctx.fillStyle = '#20242C'; ctx.beginPath(); ctx.arc(26, -1.5, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#4C6E88'; ctx.beginPath(); ctx.arc(25.7, -1.8, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = MAT.brass[0]; ctx.fillRect(18, -6, 14, 1);
  },
});

// ═══ Monaco casino ═══
registerObject(O.FELT, {
  size: [72, 60], pivot: [36, 54],
  shadow: { contact: [28, 5], cast: true },
  draw(ctx) {
    T(ctx, 0, 36, 54);
    const W = ['#B97848', '#7A4A24', '#4A2A10'], F = ['#3FA872', '#1E7A4A', '#0F4A30'];
    for (const x of [-24, 20]) rimFill(ctx, (c) => rr(c, x, -16, 5, 16, 1.5), cylGrad(ctx, x, x + 5, W), edgeOf(W[2]), 0.6, 0);
    ctx.fillStyle = W[2]; ctx.beginPath(); ctx.ellipse(0, -18, 32, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -30, -30, 30, -10, W); ctx.beginPath(); ctx.ellipse(0, -21, 32, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -24, -30, 24, -14, F); ctx.beginPath(); ctx.ellipse(0, -22, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = MAT.brass[1]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, -21.5, 30, 11, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,253,242,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, -22, 16, 5, 0, 0, Math.PI); ctx.stroke();
    for (const [x, y, rt] of [[-14, -24, -0.2], [-8, -25, 0.15]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(rt); ctx.fillStyle = '#FFFDF6'; rr(ctx, -3, -2, 6, 4.4, 0.6); ctx.fill(); ctx.fillStyle = '#C8283C'; ctx.fillRect(-1, -1, 2, 2); ctx.restore(); }
    for (const [x, c, n] of [[8, '#E83C3C', 4], [13, '#2A6AB8', 3], [17, '#F4F4F4', 2]]) for (let i = 0; i < n; i++) { ctx.fillStyle = mix(c, INK, 0.3); ctx.beginPath(); ctx.ellipse(x, -23 - i * 1.6, 2.6, 1, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, -23.6 - i * 1.6, 2.6, 1, 0, 0, Math.PI * 2); ctx.fill(); }
  },
});

function slotReels(ctx, lit) {
  ctx.fillStyle = lit ? '#FFFDF0' : '#F4F4F0'; rr(ctx, -13, -62, 26, 14, 1.5); ctx.fill();
  const sym = [['#E83C3C', 0], ['#F2C23E', 1], ['#3A8AD0', 2]];
  sym.forEach(([c, k], i) => {
    const x = -8.5 + i * 8.5, y = -55;
    ctx.fillStyle = c; ctx.beginPath();
    if (k === 0) ctx.arc(x, y, 2.6, 0, Math.PI * 2); else if (k === 1) { ctx.moveTo(x, y - 3); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 3); ctx.lineTo(x - 3, y); } else ctx.rect(x - 2.4, y - 2.4, 4.8, 4.8);
    ctx.fill();
  });
  ctx.fillStyle = lit ? '#FFE07A' : MAT.brass[1]; rr(ctx, -12, -80, 24, 6, 2); ctx.fill();
}
registerObject(O.SLOT, {
  size: [56, 100], pivot: [26, 94],
  shadow: { contact: [16, 4], cast: true },
  draw(ctx) {
    T(ctx, 0, 26, 94);
    const C = ['#E05066', '#A0223A', '#5A0E1E'];
    box(ctx, -16, 0, 32, 72, 8, C, { ret: 5, radius: 3 });
    ctx.fillStyle = formGrad(ctx, -16, -86, 16, -74, MAT.brass); rr(ctx, -16, -86, 32, 10, 4); ctx.fill();
    ctx.fillStyle = '#2A1820'; rr(ctx, -14, -64, 28, 18, 2); ctx.fill();
    slotReels(ctx, false);
    ctx.fillStyle = '#2A2A34'; rr(ctx, -10, -38, 20, 6, 1.5); ctx.fill(); ctx.fillStyle = '#8A8E98'; ctx.fillRect(-3, -36, 6, 1.5);
    ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(-16, -8, 32, 8);
    ctx.fillStyle = MAT.brass[1]; rr(ctx, -12, -14, 24, 4, 1.5); ctx.fill(); // coin tray
    // lever on the right return
    ctx.strokeStyle = MAT.metal[1]; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(20, -50); ctx.lineTo(24, -70); ctx.stroke();
    ctx.fillStyle = '#E83C3C'; ctx.beginPath(); ctx.arc(24, -72, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba('#FFFFFF', 0.25); ctx.fillRect(-15, -45, 30, 1); // worn paint at the button ledge
  },
  emissive(ctx) { T(ctx, 0, 26, 94); slotReels(ctx, true); },
});

registerObject(O.VAULT, {
  size: [64, 104], pivot: [30, 98],
  shadow: { contact: [22, 4], cast: true },
  draw(ctx) {
    T(ctx, 0, 30, 98);
    const S = MAT.metal;
    box(ctx, -24, 0, 48, 86, 10, S, { ret: 5, radius: 2 });
    // glass front over four shelves of magnets (the Collector's hoard)
    ctx.fillStyle = '#1E2A36'; ctx.fillRect(-20, -82, 40, 74);
    const r = rng(5), cols = ['#E85A5A', '#5AB0E8', '#F2C23E', '#5AD06A', '#E88A3A', '#B86AE8', '#D24C45', '#49B6C5', '#E55570'];
    for (let row = 0; row < 4; row++) {
      const y = -78 + row * 18;
      ctx.fillStyle = rgba(OCC, 0.4); ctx.fillRect(-20, y, 40, 4);
      for (let k = 0; k < 5; k++) {
        const c = cols[Math.floor(r() * cols.length)], x = -16 + k * 8 + (r() - 0.5) * 2, yy = y + 9 + (r() - 0.5) * 3;
        ctx.fillStyle = mix(c, INK, 0.45); rr(ctx, x - 2.6, yy - 2, 5.2, 5, 1.2); ctx.fill();
        ctx.fillStyle = c; rr(ctx, x - 2.8, yy - 2.6, 5.2, 4.6, 1.2); ctx.fill();
      }
      ctx.fillStyle = formGrad(ctx, 0, y + 14, 0, y + 17, S); ctx.fillRect(-20, y + 14, 40, 3);
    }
    ctx.fillStyle = 'rgba(215,250,250,0.22)'; ctx.fillRect(-20, -82, 40, 22); // the glass: sky in the upper third
    ctx.fillStyle = 'rgba(215,250,250,0.12)'; ctx.beginPath(); ctx.moveTo(-20, -40); ctx.lineTo(-8, -82); ctx.lineTo(-2, -82); ctx.lineTo(-14, -40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = formGrad(ctx, 14, -48, 20, -40, MAT.brass); rr(ctx, 15, -48, 5, 8, 1.5); ctx.fill(); // the lock
  },
});

// ═══ The Arena (New York) ═══
registerObject(O.SEAT, {
  size: [64, 56], pivot: [32, 52],
  shadow: null,
  draw(ctx) {
    T(ctx, 0, 32, 52);
    // the concrete step (seamless across the row), its nosing
    ctx.fillStyle = formGrad(ctx, 0, -14, 0, 0, ['#7A8296', '#545C73', '#363C50']); ctx.fillRect(-32, -14, 64, 14);
    ctx.fillStyle = '#8A92A6'; ctx.fillRect(-32, -15, 64, 5);
    const S = ['#E0505E', '#A82838', '#6A1424'];
    // back, seat pan folded down, armrests
    rimFill(ctx, (c) => { c.beginPath(); c.moveTo(-16, -44); c.quadraticCurveTo(0, -48, 16, -44); c.lineTo(15, -24); c.quadraticCurveTo(0, -22, -15, -24); c.closePath(); }, formGrad(ctx, -16, -48, 16, -22, S), edgeOf(S[2]));
    ctx.fillStyle = formGrad(ctx, -15, -24, 15, -16, [S[0], S[1], S[1]]); rr(ctx, -15, -25, 30, 9, 3); ctx.fill();
    ctx.fillStyle = S[2]; ctx.fillRect(-14, -17, 28, 2);
    for (const x of [-20, 17]) { ctx.fillStyle = cylGrad(ctx, x, x + 3, IRON); ctx.fillRect(x, -32, 3, 18); ctx.fillStyle = IRON[1]; rr(ctx, x - 1, -33, 5, 3, 1.5); ctx.fill(); }
    ctx.fillStyle = MAT.brass[1]; rr(ctx, -3, -40, 6, 3, 1); ctx.fill(); // seat number plate
  },
});

// The centre-hung scoreboard: housing art only; the live board (scores, clock,
// hourglass) is drawn by the renderer at boardOrigin with the legacy layout ×4 A.
registerObject(O.SCOREBOARD, {
  size: [192, 180], pivot: [96, 176],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 96, 176);
    const ox = -96, oy = -176; // legacy sprite top-left (48×44 L), ×4 A
    const H = ['#5A6274', '#2A2E38', '#14161E'];
    // the cable and the light ring
    ctx.fillStyle = cylGrad(ctx, ox + 92, ox + 100, MAT.metal); ctx.fillRect(ox + 93, oy, 6, 26);
    ctx.fillStyle = formGrad(ctx, 0, oy + 24, 0, oy + 40, H); rr(ctx, ox + 16, oy + 24, 160, 16, 4); ctx.fill();
    ctx.fillStyle = MAT.brass[1]; ctx.fillRect(ox + 16, oy + 24, 160, 3);
    for (let x = ox + 26; x < ox + 172; x += 16) { ctx.fillStyle = '#FFF6C8'; ctx.beginPath(); ctx.arc(x, oy + 33, 2.6, 0, Math.PI * 2); ctx.fill(); }
    // the bevelled housing with a slim right return
    ctx.fillStyle = H[2]; ctx.beginPath(); ctx.moveTo(ox + 168, oy + 40); ctx.lineTo(ox + 176, oy + 44); ctx.lineTo(ox + 176, oy + 132); ctx.lineTo(ox + 168, oy + 140); ctx.closePath(); ctx.fill();
    rimFill(ctx, (c) => rr(c, ox + 24, oy + 40, 144, 100, 5), formGrad(ctx, ox + 24, oy + 40, ox + 168, oy + 140, H), edgeOf(H[2]));
    ctx.fillStyle = H[0]; ctx.fillRect(ox + 28, oy + 42, 136, 3);
    // inset LED fields: the big screen and the score panels (the live board writes into them)
    ctx.fillStyle = '#0A0A12'; rr(ctx, ox + 32, oy + 48, 128, 48, 3); ctx.fill();
    ctx.fillStyle = '#1A2448'; rr(ctx, ox + 40, oy + 56, 112, 32, 2); ctx.fill();
    for (const x of [36, 108]) { ctx.fillStyle = '#0A0A12'; rr(ctx, ox + x, oy + 100, 48, 20, 2); ctx.fill(); }
    ctx.fillStyle = '#0A0A12'; rr(ctx, ox + 88, oy + 100, 16, 20, 2); ctx.fill();
    // the skirt with the team stripe
    ctx.fillStyle = formGrad(ctx, 0, oy + 128, 0, oy + 146, H); rr(ctx, ox + 32, oy + 128, 128, 16, 3); ctx.fill();
    ctx.fillStyle = '#C8283C'; ctx.fillRect(ox + 32, oy + 140, 128, 4);
    ctx.fillStyle = H[1]; rr(ctx, ox + 56, oy + 144, 80, 8, 3); ctx.fill();
    return { anchors: { boardOrigin: [ox, oy] } };
  },
  emissive(ctx) {
    T(ctx, 0, 96, 176);
    const ox = -96, oy = -176;
    for (let x = ox + 26; x < ox + 172; x += 16) { ctx.fillStyle = '#FFF2B0'; ctx.beginPath(); ctx.arc(x, oy + 33, 2.6, 0, Math.PI * 2); ctx.fill(); }
  },
});

registerObject(O.STANCHION, {
  size: [72, 140], pivot: [34, 134],
  shadow: { contact: [22, 5], cast: true },
  draw(ctx) {
    T(ctx, 0, 34, 134);
    const pad = ['#4A62B0', '#1E2A5A', '#0E1430'];
    box(ctx, -20, 0, 40, 34, 12, pad, { ret: 6, radius: 5 });
    ctx.fillStyle = rgba('#FFFFFF', 0.18); ctx.fillRect(-16, -30, 32, 2);
    ctx.fillStyle = '#C8283C'; ctx.fillRect(-20, -18, 40, 4);
    // the arm reaching up and out, then the glass board and the orange rim
    ctx.strokeStyle = MAT.steel[1]; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(0, -88); ctx.quadraticCurveTo(0, -98, 6, -104); ctx.stroke();
    ctx.strokeStyle = MAT.steel[0]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-2, -46); ctx.lineTo(-2, -88); ctx.stroke();
    const bx = -26, by = -134, bw = 56, bh = 34;
    ctx.fillStyle = 'rgba(200,230,250,0.55)'; rr(ctx, bx, by, bw, bh, 2); ctx.fill();
    ctx.strokeStyle = '#F4F4F4'; ctx.lineWidth = 2.4; ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
    ctx.strokeRect(-10, by + bh - 18, 20, 14);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(bx + 4, by + 3); ctx.lineTo(bx + 18, by + 3); ctx.lineTo(bx + 8, by + bh - 3); ctx.lineTo(bx + 3, by + bh - 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#C0522A'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(2, by + bh + 2, 12, 4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(244,240,232,0.85)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < 5; i++) { const x = -9 + i * 4.5; ctx.moveTo(x, by + bh + 5); ctx.lineTo(x * 0.6 + 1, by + bh + 18); }
    ctx.moveTo(-7, by + bh + 11); ctx.lineTo(10, by + bh + 11); ctx.stroke();
  },
});

// ── broadcast booth console: faders, three monitors (emissive) ──
function consoleScreens(ctx, lit) {
  const cols = [['#3A5AAA', '#5A7AD0'], ['#A82838', '#E85060'], ['#2A8A6A', '#5FD0A0']];
  cols.forEach(([a, b], i) => {
    const x = -27 + i * 19;
    ctx.fillStyle = lit ? b : a; rr(ctx, x, -58, 16, 12, 1); ctx.fill();
    ctx.fillStyle = lit ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.25)'; ctx.fillRect(x + 2, -55, 8, 1.4); ctx.fillRect(x + 2, -52, 11, 1.4);
  });
}
registerObject(O.CONSOLE, {
  size: [72, 72], pivot: [36, 66],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 36, 66);
    const D = ['#4A5260', '#2A2E38', '#161A22'];
    box(ctx, -32, 0, 64, 24, 18, D, { ret: 5, radius: 2 });
    for (let i = 0; i < 9; i++) { const x = -27 + i * 6; ctx.fillStyle = '#10141C'; ctx.fillRect(x, -40, 1.6, 12); ctx.fillStyle = i % 3 ? '#C8CCD4' : '#F2C23E'; rr(ctx, x - 1.4, -38 + ((i * 5) % 9), 4.4, 2.6, 0.8); ctx.fill(); }
    ctx.fillStyle = '#5FE07A'; ctx.beginPath(); ctx.arc(25, -36, 1.4, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) { const x = -29 + i * 19; ctx.fillStyle = D[1]; rr(ctx, x, -60, 20, 16, 2); ctx.fill(); ctx.fillStyle = D[2]; ctx.fillRect(x + 8, -44, 4, 3); }
    consoleScreens(ctx, false);
  },
  emissive(ctx) { T(ctx, 0, 36, 66); consoleScreens(ctx, true); },
});

// ═══ New York street ═══
registerObject(O.CART, {
  size: [80, 124], pivot: [40, 118],
  shadow: { contact: [26, 5], cast: true },
  draw(ctx) {
    T(ctx, 0, 40, 118);
    const S = MAT.metal;
    // wheels behind, the cart body, a board of magnets on its front
    for (const x of [-20, 20]) { ctx.fillStyle = '#20242C'; ctx.beginPath(); ctx.ellipse(x, -7, 7, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8A949E'; ctx.beginPath(); ctx.arc(x, -7, 2.4, 0, Math.PI * 2); ctx.fill(); }
    box(ctx, -28, -8, 56, 34, 12, S, { ret: 5, radius: 2 });
    ctx.fillStyle = '#1E2A5A'; rr(ctx, -24, -38, 46, 26, 2); ctx.fill();
    const cols = ['#E85A5A', '#F2C23E', '#5AB0E8', '#5AD06A', '#F4F4F4', '#E88A3A', '#E55570', '#49B6C5'];
    for (let i = 0; i < 8; i++) { const x = -19 + (i % 4) * 11, y = -32 + Math.floor(i / 4) * 11; ctx.fillStyle = mix(cols[i], INK, 0.45); rr(ctx, x - 3, y - 2, 7, 6, 1.4); ctx.fill(); ctx.fillStyle = cols[i]; rr(ctx, x - 3.4, y - 2.8, 7, 5.6, 1.4); ctx.fill(); }
    ctx.fillStyle = '#F2C23E'; rr(ctx, -10, -60, 20, 6, 1); ctx.fill(); ctx.fillStyle = '#1E2A5A'; ctx.fillRect(-7, -58.2, 14, 1.4);
    // the pole and a striped umbrella (blue and white)
    ctx.fillStyle = cylGrad(ctx, -1.6, 1.6, S); ctx.fillRect(-1.6, -100, 3.2, 44);
    const R = 38, ay = -112;
    for (let i = 0; i < 8; i++) {
      const t0 = Math.PI - (i / 8) * Math.PI, t1 = Math.PI - ((i + 1) / 8) * Math.PI;
      const lightT = 1 - i / 7, base = i % 2 ? ['#FFFFFF', '#F2F0EA', '#C8C6BE'] : ['#6E9CD6', '#2A6AB8', '#1E4A88'];
      ctx.fillStyle = mix(mix(base[1], base[0], lightT * 0.7), base[2], (1 - lightT) * 0.5);
      ctx.beginPath(); ctx.moveTo(0, ay); ctx.lineTo(Math.cos(t0) * R, ay + 16 + Math.sin(t0) * 8); ctx.quadraticCurveTo(Math.cos((t0 + t1) / 2) * R * 0.95, ay + 13 + Math.sin((t0 + t1) / 2) * 8, Math.cos(t1) * R, ay + 16 + Math.sin(t1) * 8); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#1E4A88'; ctx.beginPath(); ctx.arc(0, ay - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  },
});

function globes(ctx, lit) {
  for (const x of [-26, 26]) {
    ctx.fillStyle = lit ? '#B8FFB0' : formGrad(ctx, x - 7, -98, x + 7, -84, ['#9FE8A0', '#3FAE5A', '#1F6A3A']);
    ctx.beginPath(); ctx.arc(x, -91, 7, 0, Math.PI * 2); ctx.fill();
    if (!lit) { ctx.fillStyle = 'rgba(203,233,255,0.25)'; ctx.beginPath(); ctx.ellipse(x - 1.5, -95, 4.5, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
  }
}
registerObject(O.SUBWAY, {
  size: [80, 108], pivot: [40, 102],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 40, 102);
    const G = ['#4A8A5A', '#21503A', '#123020'];
    // the stairwell going down between the railings
    ctx.fillStyle = '#141820'; ctx.fillRect(-20, -26, 40, 24);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = mix('#6A7282', '#141820', i / 4); ctx.fillRect(-20, -26 + i * 6, 40, 2.5); }
    // railings: posts, top rail, a sign plate
    ctx.strokeStyle = G[1]; ctx.lineWidth = 2; ctx.beginPath();
    for (const x of [-24, -12, 0, 12, 24]) { ctx.moveTo(x, -2); ctx.lineTo(x, -34); }
    ctx.moveTo(-26, -34); ctx.lineTo(26, -34); ctx.moveTo(-26, -18); ctx.lineTo(26, -18); ctx.stroke();
    ctx.strokeStyle = G[0]; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-26, -35); ctx.lineTo(26, -35); ctx.stroke();
    ctx.fillStyle = '#1E222A'; rr(ctx, -16, -48, 32, 10, 1.5); ctx.fill();
    ctx.fillStyle = '#F4F4F0'; ctx.fillRect(-12, -44.6, 16, 2); ctx.fillStyle = '#E8742A'; ctx.beginPath(); ctx.arc(9, -43, 2.6, 0, Math.PI * 2); ctx.fill();
    // two lamp posts with green globes
    for (const x of [-26, 26]) { rimFill(ctx, (c) => rr(c, x - 2, -84, 4, 82, 1.5), cylGrad(ctx, x - 2, x + 2, G), edgeOf(G[2]), 0.8, 0); ctx.fillStyle = G[1]; rr(ctx, x - 4, -86, 8, 4, 1.5); ctx.fill(); }
    globes(ctx, false);
  },
  emissive(ctx) { T(ctx, 0, 40, 102); globes(ctx, true); },
});

registerObject(O.PIZZA, {
  size: [72, 72], pivot: [34, 66],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 34, 66);
    const R = ['#F06070', '#C8283C', '#7E1424'];
    box(ctx, -30, 0, 60, 30, 14, R, { ret: 5, radius: 2 });
    ctx.fillStyle = '#FFFDF2'; ctx.fillRect(-30, -20, 60, 6); ctx.fillStyle = '#2E8C4A'; ctx.fillRect(-30, -14, 60, 2);
    // the glass case on top: two whole pies, one with a slice gone
    ctx.fillStyle = 'rgba(52,87,118,0.35)'; ctx.fillRect(-28, -58, 56, 14);
    for (const [x, gone] of [[-13, false], [13, true]]) {
      ctx.fillStyle = '#C8862E'; ctx.beginPath(); ctx.ellipse(x, -49, 12, 4.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F2C24E'; ctx.beginPath(); ctx.ellipse(x, -49.6, 10.4, 3.8, 0, 0, Math.PI * 2); ctx.fill();
      for (const [dx, dy] of [[-5, -1], [3, 1], [5, -1.6], [-1, 1.4]]) { ctx.fillStyle = '#C8283C'; ctx.beginPath(); ctx.ellipse(x + dx, -49.6 + dy, 1.8, 0.9, 0, 0, Math.PI * 2); ctx.fill(); }
      if (gone) { ctx.fillStyle = 'rgba(52,87,118,0.9)'; ctx.beginPath(); ctx.moveTo(x, -49.6); ctx.lineTo(x + 11, -51); ctx.lineTo(x + 9, -46.5); ctx.closePath(); ctx.fill(); }
    }
    ctx.fillStyle = 'rgba(215,250,250,0.35)'; ctx.fillRect(-28, -60, 56, 5);
    ctx.fillStyle = MAT.metal[1]; ctx.fillRect(-28, -61, 56, 1.5); ctx.fillRect(-28, -44, 56, 1.5);
    // paper plates stacked on the right
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i === 3 ? '#FFFFFF' : '#E6E2D6'; ctx.beginPath(); ctx.ellipse(24, -31 - i * 1.4, 6, 2, 0, 0, Math.PI * 2); ctx.fill(); }
  },
});

registerObject(O.SWITCH, {
  size: [56, 84], pivot: [28, 78],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 28, 78);
    box(ctx, -18, -8, 36, 58, 6, MAT.steel, { ret: 5, radius: 3 });
    ctx.fillStyle = '#1E2A36'; rr(ctx, -13, -60, 26, 42, 2); ctx.fill();
    for (let y = -16; y > -64; y -= 8) { ctx.fillStyle = '#F2C23E'; ctx.fillRect(-18, y, 4, 4); ctx.fillStyle = '#1E222A'; ctx.fillRect(-18, y - 4, 4, 4); }
    // the big lever, up
    ctx.fillStyle = MAT.metal[1]; ctx.fillRect(-3, -50, 6, 26);
    ctx.fillStyle = formGrad(ctx, -10, -58, 10, -48, ['#FF7A80', '#C8283C', '#7E1424']); rr(ctx, -10, -58, 20, 9, 3); ctx.fill();
    ctx.fillStyle = formGrad(ctx, -5, -26, 5, -20, MAT.brass); rr(ctx, -6, -26, 12, 6, 1.5); ctx.fill();
    ctx.fillStyle = '#14161E'; ctx.fillRect(-1, -24.6, 2, 3.2); // the key slot
  },
});

// ═══ Milan Duomo roof: white marble spires (the roof maze's walls) ═══
registerObject(O.SPIRE, {
  size: [64, 120], pivot: [32, 116], variants: 3,
  shadow: { contact: null, cast: true },
  draw(ctx, a) {
    T(ctx, 0, 32, 116);
    const M = ['#FFFDF8', '#E8E1D4', '#A8A094'];
    const r = rng(a.variant * 11 + 3);
    box(ctx, -24, -2, 48, 22, 12, ['#E8E1D4', '#C8C0B2', '#8E867A'], { ret: 5, radius: 1.5 });
    ctx.fillStyle = rgba(OCC, 0.2); ctx.fillRect(-24, -24, 48, 3);
    // the pinnacle: a tapering shaft with a pointed window, crockets up both edges
    const shaft = (c) => { c.beginPath(); c.moveTo(-13, -36); c.lineTo(-9, -84); c.lineTo(0, -96); c.lineTo(9, -84); c.lineTo(13, -36); c.closePath(); };
    rimFill(ctx, shaft, cylGrad(ctx, -13, 13, M), edgeOf(M[2]), 1, 0.5);
    ctx.fillStyle = mix(M[1], M[2], 0.5); ctx.beginPath(); ctx.moveTo(-4, -46); ctx.lineTo(-4, -60); ctx.quadraticCurveTo(0, -68, 4, -60); ctx.lineTo(4, -46); ctx.closePath(); ctx.fill();
    for (let y = -42; y > -88; y -= 8) { const w = 13 - (y + 36) / -60 * 4 * -1; for (const sd of [-1, 1]) { const x = sd * (13 - (-36 - y) * 0.09); ctx.fillStyle = sd < 0 ? M[0] : M[2]; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sd * 4, y - 2, x + sd * 2, y - 5); ctx.lineTo(x, y - 3); ctx.closePath(); ctx.fill(); } void w; }
    // a statue on the top (a small robed figure), varied per spire
    ctx.fillStyle = M[1]; ctx.beginPath(); ctx.moveTo(-3.5, -96); ctx.lineTo(-2.5, -108); ctx.lineTo(2.5, -108); ctx.lineTo(3.5, -96); ctx.closePath(); ctx.fill();
    ctx.fillStyle = M[0]; ctx.beginPath(); ctx.arc(0, -110.5, 2.6, 0, Math.PI * 2); ctx.fill();
    if (r() < 0.5) { ctx.strokeStyle = M[1]; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(2.5, -104); ctx.lineTo(6, -108); ctx.stroke(); }
    ctx.fillStyle = rgba('#7A7266', 0.25); ctx.fillRect(-12, -40, 24, 3); // weathering under the moulding
  },
});

// ── Cinque Terre gelato stand: green and cream striped awning, a glass case of colours ──
registerObject(O.GELATO, {
  size: [76, 112], pivot: [38, 106],
  shadow: { contact: null, cast: true },
  draw(ctx) {
    T(ctx, 0, 38, 106);
    const cream = ['#FFF8EA', '#F0E4CE', '#BFAE92'];
    box(ctx, -30, 0, 60, 34, 12, cream, { ret: 5, radius: 2 });
    ctx.fillStyle = '#4FA35A'; ctx.fillRect(-30, -14, 60, 5); ctx.fillStyle = '#9AD06A'; ctx.fillRect(-30, -14, 60, 1.5);
    // glass case with tubs of colour
    ctx.fillStyle = 'rgba(52,87,118,0.3)'; ctx.fillRect(-28, -60, 56, 14);
    const cols = ['#9AD06A', '#F4E0A0', '#E85A7A', '#7A4A2A', '#F2C23E', '#F6F2EA'];
    cols.forEach((c, i) => { const x = -24 + i * 9; ctx.fillStyle = mix(c, INK, 0.3); rr(ctx, x, -52, 8, 5, 1); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + 4, -52, 4, 2.4, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 4, -52, 4, 1.4, 0, 0, Math.PI); ctx.fill(); });
    ctx.fillStyle = 'rgba(215,250,250,0.35)'; ctx.fillRect(-28, -62, 56, 5); ctx.fillStyle = MAT.metal[1]; ctx.fillRect(-28, -63, 56, 1.5);
    // posts and the striped awning, its front corner lifting
    for (const x of [-28, 26]) { ctx.fillStyle = cylGrad(ctx, x, x + 2.4, MAT.metal); ctx.fillRect(x, -88, 2.4, 26); }
    for (let i = 0; i < 8; i++) {
      const x = -34 + i * 8.5;
      ctx.fillStyle = i % 2 ? '#FFFDF2' : '#4FA35A'; if (i > 5) ctx.fillStyle = i % 2 ? '#E8E2D2' : '#3A8A46';
      ctx.beginPath(); ctx.moveTo(x, -104); ctx.lineTo(x + 8.5, -104); ctx.lineTo(x + 8.5, -88 - (i === 7 ? 3 : 0)); ctx.quadraticCurveTo(x + 4.25, -84, x, -88); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#2E6A3A'; ctx.fillRect(-34, -106, 68, 3);
    ctx.fillStyle = rgba(OCC, 0.25); ctx.fillRect(-28, -84, 56, 6); // shade under the awning
  },
});

// ═══ Gameplay cues (flat: cream paper, ink edge, one accent; drawn above the grade) ═══
const CPX = 64 / 58.18; // 1 CSS px at the desktop field tile, in A
// Duel badge (§4: two offset ticket corners; defeated becomes a check). Hangs above the head.
function duelCue(done) {
  const w = 24 * CPX, h = 18 * CPX, pad = 2 * CPX;
  return {
    size: [w + pad * 2, h + pad * 2], pivot: [pad + w / 2, pad + h], screen: [24, 18], shadow: null,
    draw(ctx) {
      ctx.translate(pad, pad); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const ticket = (x, y, tw, th) => { // a ticket with a notched side
        ctx.beginPath(); ctx.moveTo(x + 2, y); ctx.lineTo(x + tw - 2, y); ctx.quadraticCurveTo(x + tw, y, x + tw, y + 2);
        ctx.lineTo(x + tw, y + th * 0.36); ctx.arc(x + tw, y + th / 2, th * 0.14, -Math.PI / 2, Math.PI / 2, true);
        ctx.lineTo(x + tw, y + th - 2); ctx.quadraticCurveTo(x + tw, y + th, x + tw - 2, y + th); ctx.lineTo(x + 2, y + th); ctx.quadraticCurveTo(x, y + th, x, y + th - 2);
        ctx.lineTo(x, y + 2); ctx.quadraticCurveTo(x, y, x + 2, y); ctx.closePath();
      };
      ctx.lineWidth = 2 * CPX; ctx.strokeStyle = '#142C46';
      if (done) {
        ticket(w * 0.12, h * 0.12, w * 0.76, h * 0.76); ctx.fillStyle = '#FFFDF2'; ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#2E8C6A'; ctx.lineWidth = 2.6 * CPX; ctx.beginPath(); ctx.moveTo(w * 0.33, h * 0.52); ctx.lineTo(w * 0.46, h * 0.68); ctx.lineTo(w * 0.7, h * 0.32); ctx.stroke();
        return;
      }
      ticket(w * 0.3, 0, w * 0.68, h * 0.7); ctx.fillStyle = '#EF5244'; ctx.fill(); ctx.stroke();
      ticket(0, h * 0.3, w * 0.68, h * 0.7); ctx.fillStyle = '#FFFDF2'; ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#EF5244'; ctx.lineWidth = 1.6 * CPX; ctx.setLineDash([1.6 * CPX, 1.6 * CPX]);
      ctx.beginPath(); ctx.moveTo(w * 0.47, h * 0.38); ctx.lineTo(w * 0.47, h * 0.92); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#142C46'; ctx.fillRect(w * 0.09, h * 0.5, w * 0.27, 1.6 * CPX); ctx.fillRect(w * 0.09, h * 0.66, w * 0.2, 1.6 * CPX);
    },
  };
}
registerCue('duel', duelCue(false));
registerCue('duel_done', duelCue(true));

// Travel pickup (§4: an enamel luggage tag with a punched eye and folded cord, 24×30, stands on the ground)
function tagPath(c, w, h, cut) {
  c.beginPath();
  if (cut === 'clip') { c.moveTo(w * 0.32, 0); c.lineTo(w * 0.68, 0); c.lineTo(w, h * 0.22); c.lineTo(w, h - 2); c.quadraticCurveTo(w, h, w - 2, h); c.lineTo(2, h); c.quadraticCurveTo(0, h, 0, h - 2); c.lineTo(0, h * 0.22); c.closePath(); }
  else { c.moveTo(w / 2, 0); c.quadraticCurveTo(w, 0, w, h * 0.3); c.lineTo(w, h - 3); c.quadraticCurveTo(w, h, w - 3, h); c.lineTo(3, h); c.quadraticCurveTo(0, h, 0, h - 3); c.lineTo(0, h * 0.3); c.quadraticCurveTo(0, 0, w / 2, 0); c.closePath(); }
}
function tagCue(face, cut, mark) {
  const w = 24, h = 30;
  return {
    size: [40, 44], pivot: [20, 42], shadow: { contact: [9, 2.5], cast: false },
    draw(ctx) {
      ctx.translate(20, 42); ctx.rotate(-0.12); ctx.translate(-w / 2, -h - 3);
      // folded cord through the eye
      ctx.strokeStyle = '#C43A3A'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(w / 2, 5); ctx.quadraticCurveTo(w / 2 + 9, -4, w / 2 + 12, 4); ctx.quadraticCurveTo(w / 2 + 6, 7, w / 2 + 2, 6); ctx.stroke();
      // the raised enamel: brass rim and darker return, then the matte face
      ctx.save(); ctx.translate(1, 1.6); tagPath(ctx, w, h, cut); ctx.fillStyle = MAT.brass[2]; ctx.fill(); ctx.restore();
      tagPath(ctx, w, h, cut); ctx.fillStyle = MAT.brass[0]; ctx.fill();
      ctx.save(); ctx.translate(2.4, 2.4); ctx.scale((w - 4.8) / w, (h - 4.8) / h); tagPath(ctx, w, h, cut); ctx.restore();
      ctx.fillStyle = formGrad(ctx, 0, 0, w, h, face); ctx.fill();
      ctx.fillStyle = '#142C46'; ctx.beginPath(); ctx.arc(w / 2, 5, 2.2, 0, Math.PI * 2); ctx.fill(); // the punched eye
      ctx.fillStyle = MAT.brass[1]; ctx.beginPath(); ctx.arc(w / 2, 5, 3.2, 0, Math.PI * 2); ctx.arc(w / 2, 5, 2.2, 0, Math.PI * 2, true); ctx.fill();
      mark(ctx, w, h);
    },
  };
}
const GOLD = ['#FFE69A', '#F2C23E', '#C8901C'], CYAN = ['#B4F2F6', '#4CC6D8', '#2A8A9C'];
registerCue('item', tagCue(['#FFFDF2', '#F4EAD6', '#D9C9AA'], 'round', (ctx, w, h) => { // a route find: cream tag, a ruled address
  ctx.fillStyle = '#142C46'; ctx.fillRect(5, h * 0.48, w - 10, 1.6); ctx.fillRect(5, h * 0.62, w - 13, 1.6);
  ctx.fillStyle = '#EF5244'; ctx.fillRect(5, h * 0.78, 6, 3);
}));
registerCue('capsule_visited', tagCue(GOLD, 'round', (ctx, w, h) => { // a place you went: gold, a tick
  ctx.strokeStyle = '#142C46'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(7, h * 0.6); ctx.lineTo(10.5, h * 0.74); ctx.lineTo(17, h * 0.44); ctx.stroke();
}));
registerCue('capsule_planned', tagCue(CYAN, 'clip', (ctx, w, h) => { // a place still planned: cyan, clipped corners, a dotted route
  ctx.fillStyle = '#142C46'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(6 + i * 4, h * 0.66 - (i % 2) * 3, 1.3, 0, Math.PI * 2); ctx.fill(); }
}));

// Tap-to-walk marker: a flat ring on the ground and an ink chevron above it (alpha from the renderer)
registerCue('marker', {
  size: [44, 40], pivot: [22, 34], shadow: null,
  draw(ctx) {
    ctx.translate(22, 34);
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#FFFDF2';
    ctx.beginPath(); ctx.ellipse(0, -6, 18, 7.2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.strokeStyle = '#142C46'; ctx.beginPath(); ctx.ellipse(0, -6, 20, 8.4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#F2C23E'; ctx.strokeStyle = '#142C46'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-7, -28); ctx.lineTo(7, -28); ctx.lineTo(0, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
  },
});

// Photo spot (reserved by the renderer, which draws its own 22 px paper camera): the same mark as a cue
registerCue('photo_spot', {
  size: [28 * CPX, 22 * CPX], pivot: [14 * CPX, 11 * CPX], screen: [28, 22], shadow: null,
  draw(ctx) {
    const s = CPX; ctx.translate(14 * s, 11 * s); ctx.lineJoin = 'round'; ctx.lineWidth = 2 * s;
    const cw = 22 * s, ch = cw * 0.64;
    ctx.beginPath(); rr(ctx, -cw / 2, -ch / 2 + 1.5 * s, cw, ch, 3 * s); ctx.fillStyle = '#FFFDF2'; ctx.fill(); ctx.strokeStyle = '#142C46'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 1.5 * s, cw * 0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); rr(ctx, -cw * 0.24, -ch / 2 - 1.5 * s, cw * 0.3, 3.4 * s, 1 * s); ctx.fillStyle = '#142C46'; ctx.fill();
  },
});
