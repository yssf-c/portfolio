// ═══════════════════════════════════════════════
// ART · PROPS — Owner C (scenery). Contract: contracts.md §C.
//
// registerObject(O.CODE, ArtSpec)  — benches, lamps, fences, signs, hoop,
//   fire, crates, furniture, scoreboard… (ArtSpec: see plants.js header).
// registerCue(id, ArtSpec)         — gameplay cues drawn above the lighting:
//   'prompt' (talk bubble), 'prompt_photo', 'duel' (challenge ticket corners),
//   'duel_done' (check), 'item' (luggage tag pickup), 'capsule_visited',
//   'capsule_planned', 'marker' (tap target), 'photo_spot', 'sign'.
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
import { rng, mix, rgba, edgeOf, rimFill, formGrad, cylGrad, leafPair, INK, OCC } from './plants.js';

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

// ── rock: a rounded boulder in broad planes ──
registerObject(O.ROCK, {
  size: [64, 44], pivot: [32, 40], variants: 3,
  shadow: { contact: [24, 6], cast: true },
  draw(ctx, a) {
    T(ctx, 0, 32, 40);
    const r = rng(a.variant * 31 + 3);
    const pts = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = Math.PI + (i / (n - 1)) * Math.PI;
      const rad = 1 + (r() - 0.5) * 0.18;
      pts.push([Math.cos(t) * 25 * rad, Math.sin(t) * 26 * rad * (i > 2 && i < 6 ? 1 : 0.9)]);
    }
    const shape = (c) => {
      c.beginPath(); c.moveTo(-25, 0);
      for (let i = 0; i < n; i++) {
        const [x, y] = pts[i], [nx, ny] = pts[Math.min(n - 1, i + 1)];
        c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      }
      c.lineTo(25, 0); c.quadraticCurveTo(0, 3, -25, 0); c.closePath();
    };
    rimFill(ctx, shape, formGrad(ctx, -20, -26, 20, 0, MAT.stone), edgeOf(MAT.stone[2]), 1.4, 1.2);
    ctx.save(); shape(ctx); ctx.clip();
    // a lit top plane, a facet seam, the cool lower band, lichen
    ctx.fillStyle = rgba(MAT.stone[0], 0.75);
    ctx.beginPath(); ctx.moveTo(-20, -15); ctx.quadraticCurveTo(-12, -27, 4, -26); ctx.lineTo(8, -17); ctx.quadraticCurveTo(-6, -12, -20, -15); ctx.fill();
    ctx.strokeStyle = rgba(MAT.stone[2], 0.45); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(8, -17); ctx.quadraticCurveTo(14, -10, 12, -1); ctx.moveTo(-20, -15); ctx.quadraticCurveTo(-12, -8, -14, -1); ctx.stroke();
    const lg = ctx.createLinearGradient(0, -9, 0, 1);
    lg.addColorStop(0, 'rgba(36,32,62,0)'); lg.addColorStop(1, 'rgba(36,32,62,0.35)');
    ctx.fillStyle = lg; ctx.fillRect(-30, -9, 60, 10);
    ctx.fillStyle = 'rgba(160,190,110,0.45)';
    ctx.beginPath(); ctx.ellipse(-8 + r() * 10, -22, 4, 2, 0, 0, Math.PI * 2); ctx.ellipse(-16, -12, 3, 1.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
});

// ── beach umbrella: striped canopy, scalloped hem, pole leaning into the wind ──
registerObject(O.UMBRELLA, {
  size: [96, 110], pivot: [48, 106],
  shadow: { contact: [5, 2], cast: true },
  draw(ctx) {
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
      const base = red ? MAT.fabric : ['#FFF8E8', '#F2E4C8', '#C9B08E'];
      ctx.fillStyle = mix(mix(base[1], base[0], lightT * 0.8), base[2], (1 - lightT) * 0.55);
      ctx.beginPath(); ctx.moveTo(0, apexY); ctx.quadraticCurveTo((x0 * 0.5), (apexY + y0) / 2 - 4, x0, y0); ctx.quadraticCurveTo(xm, ym + 1, x1, y1); ctx.quadraticCurveTo((x1 * 0.5), (apexY + y1) / 2 - 4, 0, apexY); ctx.closePath(); ctx.fill();
    }
    // the far side of the cone (upper half) in sky-filled shade
    ctx.fillStyle = mix('#F2E4C8', '#CBE9FF', 0.2);
    ctx.beginPath(); ctx.moveTo(-R, hemY - 6); ctx.quadraticCurveTo(-R * 0.55, apexY - 2, 0, apexY); ctx.quadraticCurveTo(-R * 0.2, apexY + 6, -R, hemY - 6); ctx.fill();
    ctx.fillStyle = '#EF5244';
    ctx.beginPath(); ctx.moveTo(R, hemY - 6); ctx.quadraticCurveTo(R * 0.55, apexY - 2, 0, apexY); ctx.quadraticCurveTo(R * 0.25, apexY + 6, R, hemY - 6); ctx.fillStyle = '#B8404A'; ctx.fill();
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
function promptCue(photo) {
  const w = 28 * PX, h = 19 * PX, r = 7 * PX, tail = 6 * PX, pad = 1.5 * PX;
  return {
    size: [w + pad * 2, h + tail + pad * 2], pivot: [pad + w / 2, pad + h + tail],
    screen: [28, 25], shadow: null,
    draw(ctx) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      bubblePath(ctx, w, h, r, tail);
      ctx.fillStyle = PAPER; ctx.fill();
      ctx.strokeStyle = PINK; ctx.lineWidth = 2 * PX; ctx.stroke();
      const cx = pad + w / 2, cy = pad + h / 2;
      if (!photo) {
        ctx.fillStyle = PINK;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(cx + i * 6 * PX, cy, 1.7 * PX, 0, Math.PI * 2); ctx.fill(); }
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
registerCue('prompt', promptCue(false));
registerCue('prompt_photo', promptCue(true));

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
