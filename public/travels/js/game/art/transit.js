// ═══════════════════════════════════════════════
// ART · TRANSIT — Owner C (scenery). Contract: contracts.md §C.
//
// registerVehicle(id, ArtSpec) — ids the renderer and the facade ask for:
//   'surfboard', 'kayak'  under Youssef on water (pivot = his feet: world
//                         (px + 8, py + 16) L); a live(ctx, a) layer may move
//                         the paddle / wake.
//   'ferry'               world.ferries; pivot at (f.x·16 + 8, f.y·16 + 16) L;
//                         mirrored for the westbound boat (dest HALIFAX).
//   'car', 'train', 'plane'  the travel overlay (js/ui/fly.js) through
//                         makeCar / makeTrain / makePlane. Baked at 1 px per A;
//                         keep the legacy aspect (car 24:16, train 48:16,
//                         plane 24:16) or ask Owner F to resize .fly-plane.
// Boats on the map (O.BOAT, O.YACHT) are objects: registerObject in props.js
// or here. ArtSpec as in plants.js; shadow null for things floating on water.
// ═══════════════════════════════════════════════

import { registerVehicle, registerObject } from './core.js';
import { O } from '../tiles.js';
import { formGrad, edgeOf, rimFill, rgba, cylGrad, rng, OCC } from './plants.js';

// ── Youssef's surfboard under him in shallow water (§6 vehicles) ──
// The deck seen from the elevated front view: a long flattened pointed oval,
// a darker rail band on the near (lower) edge for thickness, the stringer,
// a nose band, and a broken wash line on the water around it. No glints.

function deck(c) {
  c.beginPath(); c.moveTo(4, 12);
  c.bezierCurveTo(10, 5, 30, 4.5, 50, 5.5);
  c.quadraticCurveTo(68, 7, 69, 11.5);
  c.quadraticCurveTo(67, 17, 46, 17.5);
  c.bezierCurveTo(26, 18, 10, 17, 4, 12);
  c.closePath();
}
registerVehicle('surfboard', {
  size: [72, 24],
  pivot: [36, 18],
  shadow: null,
  draw(ctx) {
    ctx.fillStyle = 'rgba(255,253,242,0.45)'; // wash: broken, not a full ring
    for (const [x, w] of [[6, 14], [26, 18], [52, 14]]) { ctx.beginPath(); ctx.ellipse(x + w / 2, 19.5, w / 2, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
    rimFill(ctx, deck, formGrad(ctx, 10, 5, 40, 18, ['#FFFDF2', '#EEE6D2', '#BFB39C']), edgeOf('#BFB39C'), 0.6, 1.6);
    ctx.save(); deck(ctx); ctx.clip();
    ctx.fillStyle = rgba('#BFB39C', 0.7); ctx.fillRect(0, 14.5, 72, 4);          // the near rail
    ctx.strokeStyle = '#EF5244'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(8, 11.2); ctx.quadraticCurveTo(38, 10.4, 66, 11); ctx.stroke(); // stringer
    ctx.fillStyle = '#EF5244'; ctx.fillRect(54, 4, 3.5, 14);                    // nose band
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(30, 9, 8, 2.2, 0, 0, Math.PI * 2); ctx.fill(); // wax
    ctx.restore();
  },
});

// ═══ PRODUCTION (C2): every boat, the ferry, the travel-overlay vehicles ═══
// All side views lit from the upper left: a lit upper hull, a cool shaded
// lower band, a dark boot-top at the waterline. Nothing glints.

const GLASS = ['#D7FAFA', '#70B5C9', '#345776'];
const rrect = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };
/** Broken water lines along a hull (wash), never a full ring. */
function wash(ctx, x0, x1, y, { a = 0.5, seed = 1 } = {}) {
  const r = rng(seed); ctx.fillStyle = `rgba(255,253,242,${a})`;
  for (let x = x0; x < x1; x += 10 + r() * 12) { const w = 6 + r() * 12; ctx.beginPath(); ctx.ellipse(x + w / 2, y + r() * 1.5, w / 2, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
}
/** A hull in side view: sheer line, raked bow on the right, transom on the left. */
function hullPath(c, x0, x1, deck, water, { rake = 18, sheer = 3, tuck = 6 } = {}) {
  c.beginPath(); c.moveTo(x0, deck + sheer * 0.3);
  c.quadraticCurveTo((x0 + x1) / 2, deck + sheer, x1, deck - sheer);
  c.quadraticCurveTo(x1 - rake * 0.35, water - (water - deck) * 0.2, x1 - rake, water);
  c.lineTo(x0 + tuck, water); c.lineTo(x0, deck + (water - deck) * 0.55); c.closePath();
}
function hull(ctx, x0, x1, deck, water, [lt, md, sh], { boot = '#B4313D', band = null, ...o } = {}) {
  hullPath(ctx, x0, x1, deck, water, o);
  ctx.fillStyle = formGrad(ctx, 0, deck - 4, 0, water, [lt, md, sh]); ctx.fill();
  ctx.save(); hullPath(ctx, x0, x1, deck, water, o); ctx.clip();
  if (band) { ctx.fillStyle = band; ctx.fillRect(x0, deck + 1, x1 - x0, 3.5); }
  ctx.fillStyle = boot; ctx.fillRect(x0, water - 5, x1 - x0, 5);
  ctx.fillStyle = rgba(OCC, 0.18); ctx.fillRect(x0, water - 10, x1 - x0, 5);
  ctx.restore();
  ctx.strokeStyle = edgeOf(sh); ctx.lineWidth = 1.2; hullPath(ctx, x0, x1, deck, water, o); ctx.stroke();
}

// ── the coastal ferry (world.ferries): white hull, navy band, two decks of windows, a red funnel ──
registerVehicle('ferry', {
  size: [144, 100], pivot: [32, 94], shadow: null,
  draw(ctx) {
    const W = ['#FFFFFF', '#E9EEF2', '#A9B4BE'];
    wash(ctx, 4, 138, 92, { a: 0.55, seed: 3 });
    ctx.fillStyle = 'rgba(32,85,142,0.35)'; ctx.fillRect(8, 88, 126, 4); // the hull's own dark reflection band
    hull(ctx, 6, 138, 58, 90, W, { boot: '#B4313D', band: '#1F3E78', rake: 22, sheer: 4 });
    // superstructure: two decks stepping back, a bridge with raked windows
    const deck = (x0, x1, y0, y1) => {
      ctx.fillStyle = formGrad(ctx, 0, y0, 0, y1, W); rrect(ctx, x0, y0, x1 - x0, y1 - y0, 2); ctx.fill();
      ctx.fillStyle = formGrad(ctx, 0, y0 + 3, 0, y1 - 3, GLASS, 0.34); ctx.fillRect(x0 + 4, y0 + 4, x1 - x0 - 8, (y1 - y0) * 0.42);
      ctx.fillStyle = '#E9EEF2'; for (let x = x0 + 12; x < x1 - 4; x += 9) ctx.fillRect(x, y0 + 4, 1.6, (y1 - y0) * 0.42);
      ctx.fillStyle = rgba(OCC, 0.3); ctx.fillRect(x0, y1 - 1, x1 - x0, 2);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x0 - 2, y0 - 1.5, x1 - x0 + 4, 2);
    };
    deck(20, 118, 42, 58); deck(34, 106, 28, 42);
    ctx.fillStyle = formGrad(ctx, 0, 16, 0, 28, W); ctx.beginPath(); ctx.moveTo(86, 28); ctx.lineTo(88, 16); ctx.lineTo(108, 16); ctx.lineTo(114, 28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2A3446'; ctx.beginPath(); ctx.moveTo(92, 18); ctx.lineTo(107, 18); ctx.lineTo(111, 24); ctx.lineTo(90, 24); ctx.closePath(); ctx.fill();
    // funnel with its band, a mast, railings on the upper deck
    ctx.fillStyle = cylGrad(ctx, 52, 66, ['#F06A5A', '#D24C45', '#8E2E30']); ctx.beginPath(); ctx.moveTo(52, 28); ctx.lineTo(54, 8); ctx.lineTo(68, 8); ctx.lineTo(66, 28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1F2430'; ctx.fillRect(54, 6, 14, 4); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(53, 16, 14, 3);
    ctx.fillStyle = '#5E6A78'; ctx.fillRect(98, 2, 1.6, 14);
    ctx.strokeStyle = '#5E6A78'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(20, 37); ctx.lineTo(34, 37); for (let x = 20; x <= 34; x += 3.5) { ctx.moveTo(x, 37); ctx.lineTo(x, 42); } ctx.moveTo(6, 52); ctx.lineTo(20, 52); for (let x = 6; x <= 20; x += 3.5) { ctx.moveTo(x, 52); ctx.lineTo(x, 58); } ctx.stroke();
    // portholes along the hull, the anchor at the bow
    ctx.fillStyle = '#2A3446'; for (let x = 24; x < 120; x += 11) { ctx.beginPath(); ctx.arc(x, 72, 2.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#3A3E48'; ctx.fillRect(124, 63, 4, 3);
  },
  emissive(ctx) { ctx.fillStyle = '#FFF1AD'; for (let x = 24; x < 116; x += 9) ctx.fillRect(x, 46, 6, 6); for (let x = 38; x < 104; x += 9) ctx.fillRect(x, 32, 6, 5); ctx.fillStyle = '#FFAF5E'; for (let x = 24; x < 120; x += 11) { ctx.beginPath(); ctx.arc(x, 72, 1.8, 0, Math.PI * 2); ctx.fill(); } },
});

// ── Nerja's yellow sea kayak, the double paddle swinging in the live layer ──
function kayakDeck(c) { c.beginPath(); c.moveTo(2, 13); c.bezierCurveTo(14, 5, 58, 5, 74, 12); c.bezierCurveTo(58, 19, 14, 20, 2, 13); c.closePath(); }
registerVehicle('kayak', {
  size: [76, 26], pivot: [38, 18], shadow: null,
  draw(ctx) {
    wash(ctx, 0, 76, 20, { a: 0.45, seed: 5 });
    rimFill(ctx, kayakDeck, formGrad(ctx, 0, 6, 0, 20, ['#FFE48A', '#F2C23E', '#B8861E']), edgeOf('#B8861E'), 0.6, 1.6);
    ctx.save(); kayakDeck(ctx); ctx.clip(); ctx.fillStyle = rgba('#B8861E', 0.6); ctx.fillRect(0, 15, 76, 5); ctx.restore();
    ctx.fillStyle = '#2A2E38'; ctx.beginPath(); ctx.ellipse(38, 11.5, 11, 4, 0, 0, Math.PI * 2); ctx.fill(); // cockpit
    ctx.fillStyle = '#3A3E48'; ctx.beginPath(); ctx.ellipse(38, 11, 12.5, 5, 0, Math.PI, 0); ctx.lineTo(50.5, 11.5); ctx.ellipse(38, 11.5, 11, 4, 0, 0, Math.PI, true); ctx.fill();
    ctx.strokeStyle = 'rgba(42,46,56,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(8, 12); ctx.lineTo(26, 11); ctx.moveTo(50, 11); ctx.lineTo(70, 12); ctx.stroke(); // deck lines
  },
  live(ctx, a) {
    const t = a.scene && a.scene.reducedMotion ? 0 : a.t, sw = Math.sin(t * 5) * 0.32;
    ctx.save(); ctx.translate(0, -10); ctx.rotate(sw);
    ctx.fillStyle = '#5A5E6A'; ctx.fillRect(-27, -0.9, 54, 1.8);
    for (const sx of [-1, 1]) { ctx.fillStyle = formGrad(ctx, 0, -4, 0, 4, ['#FFB08A', '#E8742A', '#9A4A1A']); ctx.beginPath(); ctx.ellipse(sx * 28, 0, 6, 2.8, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  },
});

// ── boats on the map ──
// O.BOAT: a small open fishing boat (Larache blue, a Maritime dory, a green one);
// the vehicle 'boat' is the same boat.
const BOAT_COL = [[['#9FD0F2', '#3F86C8', '#1F4E86'], '#FFFDF6', '#E8B23E'], [['#FFFFFF', '#E9E5DA', '#A9A292'], '#B4313D', '#2E6FB0'], [['#A6DCA6', '#4E9A62', '#2A5E3A'], '#FFFDF6', '#D24C45']];
function fishingBoat(ctx, v) {
  const [H, rail, trim] = BOAT_COL[v % 3];
  wash(ctx, 2, 94, 50, { a: 0.5, seed: 7 + v });
  ctx.fillStyle = 'rgba(32,85,142,0.3)'; ctx.fillRect(8, 47, 82, 3);
  // inside of the hull (seen from above: the open boat), thwarts, a coil of rope
  ctx.fillStyle = formGrad(ctx, 0, 26, 0, 36, ['#C9A27A', '#8A6440', '#5A3E2A']); ctx.beginPath(); ctx.ellipse(48, 31, 40, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#B88A5A'; for (const x of [32, 56]) ctx.fillRect(x, 26, 4, 10);
  ctx.strokeStyle = '#E8D8B4'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(70, 31, 5, 2.4, 0, 0, Math.PI * 2); ctx.stroke();
  hull(ctx, 6, 94, 32, 48, H, { boot: '#2A2E38', band: rail, rake: 14, sheer: 5, tuck: 4 });
  ctx.fillStyle = trim; ctx.fillRect(14, 40, 60, 1.6); // a painted line along the strake
  ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(84, 37, 2.6, 0, Math.PI * 2); ctx.fill(); // the eye at the bow
  // a short mast with a furled sail
  ctx.fillStyle = '#6A4A30'; ctx.fillRect(44, 2, 2.2, 30);
  ctx.fillStyle = formGrad(ctx, 0, 6, 0, 28, ['#FFFDF6', '#E9E2D0', '#B8AE96']); ctx.beginPath(); ctx.moveTo(46, 4); ctx.quadraticCurveTo(52, 14, 47, 28); ctx.lineTo(46, 28); ctx.closePath(); ctx.fill();
}
registerObject(O.BOAT, { size: [100, 60], pivot: [50, 52], variants: 3, shadow: null, draw(ctx, a) { fishingBoat(ctx, a.variant || 0); } });
registerVehicle('boat', { size: [100, 60], pivot: [50, 52], shadow: null, draw(ctx) { fishingBoat(ctx, 0); } });

// O.YACHT: a Monaco motor yacht, sleek white, dark glass bands, teak aft deck, a flag
registerObject(O.YACHT, {
  size: [176, 96], pivot: [88, 86], variants: 2, shadow: null,
  draw(ctx, a) {
    const v = a.variant || 0, W = ['#FFFFFF', '#ECEFF2', '#A6B0BA'];
    wash(ctx, 4, 172, 86, { a: 0.55, seed: 11 + v });
    ctx.fillStyle = 'rgba(32,85,142,0.32)'; ctx.fillRect(10, 82, 156, 4);
    hull(ctx, 6, 172, 52, 84, W, { boot: v ? '#1F3E78' : '#2A2E38', band: null, rake: 34, sheer: 6, tuck: 2 });
    ctx.fillStyle = v ? '#1F3E78' : '#2A2E38'; ctx.fillRect(20, 64, 120, 4); // the hull's dark window band
    ctx.fillStyle = 'rgba(160,200,230,0.45)'; ctx.fillRect(30, 64.5, 30, 1.6);
    // teak aft deck, the stepped superstructure with long dark glazing, a radar arch
    ctx.fillStyle = formGrad(ctx, 0, 46, 0, 54, ['#E8C08E', '#B88A5A', '#7E5A3A']); ctx.fillRect(8, 48, 36, 5);
    const tier = (x0, x1, y0, y1, slope) => {
      ctx.fillStyle = formGrad(ctx, 0, y0, 0, y1, W); ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0 + 4, y0); ctx.lineTo(x1 - slope, y0); ctx.lineTo(x1, y1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#26303E'; ctx.beginPath(); ctx.moveTo(x0 + 10, y1 - 3); ctx.lineTo(x0 + 12, y0 + 3); ctx.lineTo(x1 - slope - 2, y0 + 3); ctx.lineTo(x1 - 6, y1 - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(203,233,255,0.25)'; ctx.fillRect(x0 + 14, y0 + 4, (x1 - x0) * 0.3, 2);
    };
    tier(40, 136, 36, 52, 18); tier(58, 116, 22, 36, 14);
    ctx.strokeStyle = '#E9EEF2'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(70, 22); ctx.quadraticCurveTo(80, 8, 92, 22); ctx.stroke();
    ctx.fillStyle = '#C9CDD4'; ctx.fillRect(79, 6, 4, 3);
    ctx.strokeStyle = '#8A949E'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(136, 48); ctx.lineTo(170, 48); for (let x = 140; x < 170; x += 5) { ctx.moveTo(x, 48); ctx.lineTo(x, 52); } ctx.stroke();
    ctx.fillStyle = '#8A949E'; ctx.fillRect(10, 30, 1.2, 20);
    ctx.fillStyle = '#D24C45'; ctx.fillRect(11, 30, 10, 3.5); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(11, 33.5, 10, 3.5);
  },
  emissive(ctx) { ctx.fillStyle = '#FFF1AD'; ctx.fillRect(54, 41, 60, 6); ctx.fillRect(72, 27, 30, 5); ctx.fillStyle = '#FFAF5E'; for (let x = 24; x < 138; x += 10) ctx.fillRect(x, 65, 5, 2); },
});

// O.BIKE belongs to C1 (props.js); see requests-for-A C1-2.

// ── the travel overlay (js/ui/fly.js): car 96×64, train 192×64, plane 96×64 A ──
registerVehicle('car', {
  size: [96, 64], pivot: [48, 60], shadow: null,
  draw(ctx) {
    const B = ['#7FE0D4', '#2AA8A0', '#16706A'];
    // the board strapped on the roof rack
    ctx.fillStyle = '#3A3E48'; ctx.fillRect(28, 13, 40, 3);
    ctx.fillStyle = formGrad(ctx, 0, 6, 0, 13, ['#FFFDF2', '#EEE6D2', '#BFB39C']); ctx.beginPath(); ctx.moveTo(6, 10); ctx.quadraticCurveTo(40, 4, 88, 8); ctx.quadraticCurveTo(92, 10, 86, 12); ctx.quadraticCurveTo(40, 14, 6, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#EF5244'; ctx.fillRect(14, 9.5, 64, 1.4);
    ctx.strokeStyle = '#2A2E38'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(34, 8); ctx.lineTo(34, 16); ctx.moveTo(60, 8); ctx.lineTo(60, 16); ctx.stroke();
    // body: cabin with an upright hatch (left) and a raked screen (right)
    ctx.fillStyle = formGrad(ctx, 0, 16, 0, 54, B);
    ctx.beginPath(); ctx.moveTo(6, 50); ctx.lineTo(6, 34); ctx.quadraticCurveTo(8, 20, 16, 17); ctx.lineTo(60, 17); ctx.quadraticCurveTo(66, 18, 74, 30); ctx.lineTo(88, 34); ctx.quadraticCurveTo(93, 36, 92, 46); ctx.lineTo(92, 50); ctx.closePath(); ctx.fill();
    ctx.fillStyle = formGrad(ctx, 0, 20, 0, 32, GLASS, 0.34); ctx.beginPath(); ctx.moveTo(14, 31); ctx.quadraticCurveTo(15, 22, 20, 21); ctx.lineTo(38, 21); ctx.lineTo(38, 31); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(42, 21); ctx.lineTo(59, 21); ctx.quadraticCurveTo(64, 23, 70, 31); ctx.lineTo(42, 31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(B[2], 0.9); ctx.fillRect(38, 21, 4, 11);
    ctx.fillStyle = rgba(B[2], 0.5); ctx.fillRect(6, 42, 86, 8); ctx.fillStyle = rgba('#FFFFFF', 0.25); ctx.fillRect(8, 33, 80, 1.4);
    ctx.fillStyle = '#C9CDD4'; ctx.fillRect(4, 48, 10, 3); ctx.fillRect(84, 48, 10, 3);
    ctx.fillStyle = '#FFF1C8'; ctx.fillRect(88, 37, 4, 3); ctx.fillStyle = '#D24C45'; ctx.fillRect(5, 36, 3, 4);
    ctx.fillStyle = '#C9CDD4'; ctx.fillRect(44, 36, 6, 1.6);
    for (const x of [24, 74]) { ctx.fillStyle = '#1E2028'; ctx.beginPath(); ctx.arc(x, 50, 10, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = formGrad(ctx, x - 5, 45, x + 5, 55, ['#E9EEF0', '#A9B0B6', '#5E6670']); ctx.beginPath(); ctx.arc(x, 50, 5, 0, Math.PI * 2); ctx.fill(); }
  },
});
registerVehicle('train', {
  size: [192, 64], pivot: [96, 60], shadow: null,
  draw(ctx) {
    const B = ['#FFF8EA', '#F0E2C4', '#B8A88E'];
    for (const x0 of [2, 98]) {
      const x1 = x0 + 92, nose = x0 === 98;
      ctx.fillStyle = formGrad(ctx, 0, 10, 0, 50, B); ctx.beginPath(); ctx.moveTo(x0, 50); ctx.lineTo(x0, 16); ctx.quadraticCurveTo(x0, 11, x0 + 6, 11); ctx.lineTo(nose ? x1 - 16 : x1, 11);
      if (nose) { ctx.quadraticCurveTo(x1 + 2, 14, x1 + 2, 36); ctx.lineTo(x1 + 2, 50); } else ctx.lineTo(x1, 50);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8A8E9A'; ctx.fillRect(x0 + 4, 8, (nose ? 72 : 88), 4);
      ctx.fillStyle = '#C8642A'; ctx.fillRect(x0, 38, nose ? 94 : 92, 4); ctx.fillStyle = '#9A4A1A'; ctx.fillRect(x0, 42, nose ? 94 : 92, 1.4);
      ctx.fillStyle = formGrad(ctx, 0, 16, 0, 30, GLASS, 0.34); for (let x = x0 + 6; x < x1 - (nose ? 22 : 6); x += 16) rrect(ctx, x, 17, 12, 13, 2), ctx.fill();
      if (nose) { ctx.beginPath(); ctx.moveTo(x1 - 14, 17); ctx.quadraticCurveTo(x1 - 2, 18, x1, 30); ctx.lineTo(x1 - 14, 30); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#FFF1C8'; ctx.fillRect(x1 - 2, 44, 4, 3); }
      ctx.fillStyle = rgba(B[2], 0.6); ctx.fillRect(x0, 46, 94, 4);
      for (const bx of [x0 + 14, x0 + 70]) { ctx.fillStyle = '#2A2E38'; ctx.fillRect(bx - 4, 50, 22, 5); for (const w of [bx, bx + 14]) { ctx.fillStyle = '#1E2028'; ctx.beginPath(); ctx.arc(w, 55, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8A8E9A'; ctx.beginPath(); ctx.arc(w, 55, 2, 0, Math.PI * 2); ctx.fill(); } }
    }
    ctx.fillStyle = '#5E6670'; ctx.fillRect(94, 18, 6, 26);
    ctx.strokeStyle = '#3A3E48'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(126, 8); ctx.lineTo(134, 1); ctx.lineTo(144, 8); ctx.stroke();
  },
});
registerVehicle('plane', {
  size: [96, 64], pivot: [48, 40], shadow: null,
  draw(ctx) {
    const W = ['#FFFFFF', '#E9EEF4', '#A9B4C2'];
    // far wing, behind the fuselage
    ctx.fillStyle = formGrad(ctx, 0, 14, 0, 30, ['#D9DEE6', '#B4BCC8', '#7E8898']); ctx.beginPath(); ctx.moveTo(40, 30); ctx.lineTo(50, 12); ctx.lineTo(58, 12); ctx.lineTo(56, 30); ctx.closePath(); ctx.fill();
    // the tail: a fin with the red mark
    ctx.fillStyle = formGrad(ctx, 0, 8, 0, 32, ['#FF8A80', '#E84848', '#9A2A30']); ctx.beginPath(); ctx.moveTo(6, 32); ctx.lineTo(8, 8); ctx.lineTo(16, 8); ctx.lineTo(24, 30); ctx.closePath(); ctx.fill();
    // fuselage
    ctx.fillStyle = formGrad(ctx, 0, 26, 0, 44, W); ctx.beginPath(); ctx.moveTo(6, 34); ctx.quadraticCurveTo(10, 27, 24, 27); ctx.lineTo(80, 27); ctx.quadraticCurveTo(92, 28, 94, 36); ctx.quadraticCurveTo(92, 42, 80, 43); ctx.lineTo(24, 43); ctx.quadraticCurveTo(10, 42, 6, 34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2F62B8'; ctx.fillRect(12, 37, 76, 2.2);
    ctx.fillStyle = '#2A3446'; for (let x = 28; x < 78; x += 6) { ctx.beginPath(); ctx.arc(x, 32, 1.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(84, 30); ctx.quadraticCurveTo(90, 31, 91, 34); ctx.lineTo(84, 34); ctx.closePath(); ctx.fill();
    // near wing and engine
    ctx.fillStyle = formGrad(ctx, 0, 36, 0, 58, W); ctx.beginPath(); ctx.moveTo(42, 38); ctx.lineTo(56, 38); ctx.lineTo(50, 58); ctx.lineTo(42, 58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = cylGrad(ctx, 44, 60, ['#E9EEF4', '#A9B4C2', '#5E6878']); rrect(ctx, 44, 44, 18, 7, 3.5); ctx.fill();
    ctx.fillStyle = '#2A2E38'; ctx.beginPath(); ctx.ellipse(62, 47.5, 1.4, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = formGrad(ctx, 0, 30, 0, 38, W); ctx.beginPath(); ctx.moveTo(6, 32); ctx.lineTo(20, 32); ctx.lineTo(18, 36); ctx.lineTo(4, 36); ctx.closePath(); ctx.fill();
  },
});
