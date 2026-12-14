// ═══════════════════════════════════════════════
// DREAM DECOR — Chapter 6's scenery layer (renderer setDecor): the five
// dreams' one impossible change each (§11 "Dreams in order"), and the
// fridge's light at night. HD: every shape is an antialiased path in world
// L (16 per tile, 4 A per L) with soft modelling from the upper-left light,
// no 1-unit fillRects, no glow halos. The dream's colour itself is the
// atmosphere preset (data/atmosphere.js, applied once by light.js).
//
//   createDreamDecor({ crossing }) → decor
//   decor.set({ fridge?, ball?, pass? })   what to show right now
//     fridge  the house fridge is lit from inside (a dream is waiting)
//     ball    the ball still lies on the dark court (dream 5)
//     pass    the boarding pass lying on the world map
//   Per map (view.map): dream_coxbay (whales cross a starry sky, Fate a small
//   figure on the horizon), dream_hopewell (the sea hangs overhead, the
//   lighthouse with Fate on top, the car drives itself along the seabed road),
//   dream_amsterdam (a canal runs upside down across the top of the view,
//   bicycles ride it; Fate on the bridge crossed last), dream_tangier (across
//   the strait, the white town where Spain should be), arena (the ball).
// ═══════════════════════════════════════════════

import { fateBridge } from '../game/dreams.js';
import { COXBAY_ROWS, HOPEWELL_LIGHT } from '../game/maps/dreams.js';
import { NEWYORK_DREAM } from '../game/dreams.js';

const TILE = 16;
const A = 0.25; // 1 A in L
const TAU = Math.PI * 2;
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h >>> 0) / 4294967296; };

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}
function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => gr.addColorStop(stops.length === 3 ? [0, 0.54, 1][i] : i / (stops.length - 1), c));
  return gr;
}

// ── Cox Bay: the sky full of stars, whales swimming through it ──
function starSky(g, v, rows, t) {
  const y0 = Math.max(0, v.y0), y1 = Math.min(rows - 1, v.y1);
  if (y1 < y0) return;
  const x0 = v.x0 * TILE, x1 = (v.x1 + 1) * TILE;
  g.fillStyle = lin(g, 0, 0, 0, rows * TILE, ['#0A0E30', '#141C52', '#24306E']);
  g.fillRect(x0, y0 * TILE, x1 - x0, (y1 - y0 + 1) * TILE);
  // the horizon's own light, low over the sea
  g.fillStyle = lin(g, 0, rows * TILE - 14, 0, rows * TILE, ['rgba(120,130,230,0)', 'rgba(120,130,230,0.1)', 'rgba(120,130,230,0.2)']);
  g.fillRect(x0, rows * TILE - 14, x1 - x0, 14);
  for (let y = y0; y <= y1; y++) for (let x = v.x0; x <= v.x1; x++) {
    for (let k = 0; k < 3; k++) {
      const h = hash(x * 3 + k, y * 7 + k);
      if (h < 0.5) continue;
      const tw = 0.55 + 0.45 * Math.sin(t * (0.8 + h * 2.2) + h * 40);
      const r = h > 0.94 ? 0.62 : h > 0.8 ? 0.42 : 0.28;
      g.fillStyle = `rgba(${h > 0.9 ? '255,246,224' : '214,222,255'},${(0.4 + 0.55 * tw).toFixed(3)})`;
      g.beginPath(); g.arc(x * TILE + hash(x, y + k) * 15.5, y * TILE + hash(y, x + k) * 15.5, r, 0, TAU); g.fill();
    }
  }
}
/** A humpback, side on, swimming right; s = scale (1 ≈ 1.6 tiles long). */
function whale(g, x, y, s, t) {
  const L = 26 * s, H = 7.5 * s;
  const fl = Math.sin(t * 1.8) * 0.35;           // the fluke's beat
  g.save();
  g.translate(x, y);
  // body: a long rounded teardrop, the head blunt on the right
  g.fillStyle = lin(g, 0, -H / 2, 0, H / 2, ['#3A5290', '#2A3F7A', '#1D2C5C']);
  g.beginPath();
  g.moveTo(L, 0.4 * s);
  g.bezierCurveTo(L, -H * 0.55, L * 0.55, -H * 0.72, L * 0.25, -H * 0.38);
  g.bezierCurveTo(L * 0.08, -H * 0.18, 0, -0.6 * s, -1.5 * s, 0);
  g.bezierCurveTo(0, 0.9 * s, L * 0.2, H * 0.42, L * 0.5, H * 0.5);
  g.bezierCurveTo(L * 0.8, H * 0.56, L, H * 0.3, L, 0.4 * s);
  g.fill();
  // pale throat grooves
  g.fillStyle = 'rgba(159,180,234,0.85)';
  g.beginPath();
  g.moveTo(L * 0.98, H * 0.12); g.bezierCurveTo(L * 0.9, H * 0.48, L * 0.6, H * 0.52, L * 0.42, H * 0.38);
  g.bezierCurveTo(L * 0.6, H * 0.3, L * 0.85, H * 0.25, L * 0.98, H * 0.12);
  g.fill();
  g.strokeStyle = 'rgba(42,63,122,0.5)'; g.lineWidth = 1.2 * A * s;
  g.beginPath();
  for (let k = 0; k < 3; k++) { const yy = H * (0.22 + k * 0.08); g.moveTo(L * 0.88, yy); g.lineTo(L * 0.6, yy + 0.3 * s); }
  g.stroke();
  // the long pectoral fin, hanging
  g.fillStyle = '#24376C';
  g.beginPath();
  g.moveTo(L * 0.66, H * 0.3);
  g.quadraticCurveTo(L * 0.55, H * 1.1, L * 0.38, H * 1.25);
  g.quadraticCurveTo(L * 0.5, H * 0.8, L * 0.58, H * 0.32);
  g.fill();
  // the fluke, beating
  g.save(); g.translate(-1.2 * s, 0); g.rotate(fl);
  g.fillStyle = '#2A3F7A';
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(-3 * s, -3.6 * s, -6.2 * s, -3.4 * s);
  g.quadraticCurveTo(-4.2 * s, -0.4 * s, -2.4 * s, 0);
  g.quadraticCurveTo(-4.2 * s, 0.4 * s, -6.2 * s, 3.4 * s);
  g.quadraticCurveTo(-3 * s, 3.6 * s, 0, 0);
  g.fill();
  g.restore();
  // eye and a small dorsal hump
  g.fillStyle = '#1A2550';
  g.beginPath(); g.moveTo(L * 0.3, -H * 0.36); g.quadraticCurveTo(L * 0.27, -H * 0.62, L * 0.22, -H * 0.4); g.fill();
  g.fillStyle = '#EEF3FF';
  g.beginPath(); g.arc(L * 0.86, H * 0.02, 0.5 * s, 0, TAU); g.fill();
  g.restore();
}
/** A tiny standing figure on the horizon (Fate, far away). */
function farFigure(g, x, y) {
  g.fillStyle = '#05060F';
  g.beginPath(); g.arc(x, y - 3.4, 0.9, 0, TAU); g.fill();
  rrect(g, x - 0.85, y - 2.6, 1.7, 2.6, 0.6); g.fill();
}

// ── Hopewell: the car on the seabed road, the lighthouse, the sea overhead ──
function seabedCar(g, x, y, t) {
  // contact shade, then a small rounded hatchback, blue, lit from the upper left
  g.fillStyle = 'rgba(16,28,52,0.35)';
  g.beginPath(); g.ellipse(x + 11, y + 12.6, 12, 1.8, 0, 0, TAU); g.fill();
  g.fillStyle = lin(g, 0, y + 1, 0, y + 11, ['#7FA6F0', '#3A6FD8', '#24468E']);
  g.beginPath();
  g.moveTo(x + 1, y + 10.5);
  g.lineTo(x + 1, y + 6.5); g.quadraticCurveTo(x + 1.5, y + 4.6, x + 4, y + 4.4);
  g.lineTo(x + 6.5, y + 1.2); g.quadraticCurveTo(x + 7.4, y + 0.4, x + 9, y + 0.4);
  g.lineTo(x + 15, y + 0.4); g.quadraticCurveTo(x + 16.6, y + 0.6, x + 17.6, y + 2);
  g.lineTo(x + 19.6, y + 4.6); g.quadraticCurveTo(x + 22, y + 5, x + 22, y + 7.4);
  g.lineTo(x + 22, y + 10.5); g.closePath(); g.fill();
  // glass: muted sky in the upper third, darker below
  g.fillStyle = lin(g, 0, y + 1.4, 0, y + 4.4, ['#D7FAFA', '#70B5C9', '#345776']);
  g.beginPath(); g.moveTo(x + 7.2, y + 4.4); g.lineTo(x + 9, y + 1.6); g.lineTo(x + 11.6, y + 1.6); g.lineTo(x + 11.6, y + 4.4); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x + 12.6, y + 1.6); g.lineTo(x + 15, y + 1.6); g.lineTo(x + 17.4, y + 4.4); g.lineTo(x + 12.6, y + 4.4); g.closePath(); g.fill();
  // wheels
  for (const wx of [x + 5.5, x + 17]) {
    g.fillStyle = '#1B2742'; g.beginPath(); g.arc(wx, y + 10.6, 2.3, 0, TAU); g.fill();
    g.fillStyle = '#82A5B0'; g.beginPath(); g.arc(wx, y + 10.6, 1, 0, TAU); g.fill();
  }
  // the playlist: one small brass note rising off the roof at a time
  const n = (t * 0.7) % 1;
  g.globalAlpha = Math.sin(n * Math.PI);
  const nx = x + 12 + n * 5, ny = y - 2 - n * 7;
  g.fillStyle = '#FFCE58'; g.strokeStyle = '#FFCE58'; g.lineWidth = 1.5 * A;
  g.beginPath(); g.ellipse(nx, ny, 1.2, 0.9, -0.4, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(nx + 1.05, ny - 0.2); g.lineTo(nx + 1.05, ny - 4.4); g.quadraticCurveTo(nx + 2.6, ny - 3.6, nx + 2.8, ny - 2.2); g.stroke();
  g.globalAlpha = 1;
}
function lighthouse(g, lx, ly) {
  // a white tower rising from behind the lantern post to a gallery at the top
  // of the map, where Fate stands (drawn on the ground layer, so Fate and
  // Youssef stand in front of it); one red band, the lantern room behind Fate
  const cx = lx + 8, base = ly + 14, top = ly - 1;
  g.fillStyle = 'rgba(16,28,52,0.3)';
  g.beginPath(); g.ellipse(cx + 1, base + 0.6, 6, 1.4, 0, 0, TAU); g.fill();
  g.fillStyle = lin(g, cx - 4.6, 0, cx + 4.6, 0, ['#FFFDF2', '#E8E2D4', '#B8B0A4']);
  g.beginPath(); g.moveTo(cx - 4.6, base); g.lineTo(cx - 3.4, top); g.lineTo(cx + 3.4, top); g.lineTo(cx + 4.6, base); g.closePath(); g.fill();
  g.fillStyle = lin(g, cx - 4.4, 0, cx + 4.4, 0, ['#EF5244', '#C8483C', '#8E2F32']);
  g.beginPath(); g.moveTo(cx - 4.2, base - 5); g.lineTo(cx - 3.9, base - 8.6); g.lineTo(cx + 3.9, base - 8.6); g.lineTo(cx + 4.2, base - 5); g.closePath(); g.fill();
  // the lantern room above the gallery, then the gallery rail
  g.fillStyle = '#FFF6B0'; rrect(g, cx - 2.6, top - 8.5, 5.2, 6.5, 0.8); g.fill();
  g.strokeStyle = '#344F68'; g.lineWidth = 1.2 * A;
  g.beginPath(); g.moveTo(cx - 0.9, top - 8.5); g.lineTo(cx - 0.9, top - 2); g.moveTo(cx + 0.9, top - 8.5); g.lineTo(cx + 0.9, top - 2); g.stroke();
  g.fillStyle = '#344F68';
  g.beginPath(); g.moveTo(cx - 3.4, top - 8.3); g.quadraticCurveTo(cx, top - 12, cx + 3.4, top - 8.3); g.closePath(); g.fill();
  rrect(g, cx - 4.8, top - 2.2, 9.6, 2.2, 0.6); g.fill();
}
/** The sea, hanging upside down across the top of the view, dripping. */
function seaOverhead(g, v, t) {
  const h = 11;
  g.fillStyle = lin(g, 0, v.oy, 0, v.oy + h, ['#20558E', '#248BB0', '#39B9BD']);
  g.beginPath();
  g.moveTo(v.ox - 2, v.oy - 1);
  g.lineTo(v.ox + v.w + 2, v.oy - 1);
  for (let x = v.ox + v.w + 2; x >= v.ox - 2; x -= 4) {
    g.lineTo(x, v.oy + h + Math.sin(x * 0.18 + t * 1.3) * 1.1 + Math.sin(x * 0.07 - t * 0.6) * 0.8);
  }
  g.closePath(); g.fill();
  // the underside of the surface: broken pale lines (the waves, from below)
  g.strokeStyle = 'rgba(152,244,223,0.55)'; g.lineWidth = 1.5 * A; g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const x = v.ox + ((i * 61 + t * 6) % (v.w + 20)) - 10, y = v.oy + h - 1.5 + Math.sin(x * 0.18 + t * 1.3) * 1.1;
    g.moveTo(x, y); g.lineTo(x + 4 + (i % 3) * 2, y);
  }
  g.stroke();
  // drops falling out of it
  g.strokeStyle = 'rgba(152,220,244,0.7)'; g.lineWidth = 1.5 * A;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const x = v.ox + ((i * 53 + 17) % v.w), y = v.oy + h + ((t * 60 + i * 17) % 40);
    g.moveTo(x, y); g.lineTo(x, y + 2.6);
  }
  g.stroke();
}

// ── Amsterdam: a canal running upside down across the top, bicycles on it ──
function canalOverhead(g, v, t) {
  const h = 18;
  // the canal water, then the brick quay edge along its underside
  g.fillStyle = lin(g, 0, v.oy, 0, v.oy + h, ['#14404C', '#1D5A6A', '#2E7480']);
  g.fillRect(v.ox, v.oy, v.w, h);
  g.fillStyle = '#7A3C30'; g.fillRect(v.ox, v.oy + h, v.w, 3);
  g.fillStyle = '#A44E3D'; g.fillRect(v.ox, v.oy + h, v.w, 1.4);
  g.strokeStyle = 'rgba(78,30,24,0.6)'; g.lineWidth = 1 * A;
  g.beginPath();
  for (let x = Math.floor(v.ox / 6) * 6; x < v.ox + v.w; x += 6) { g.moveTo(x, v.oy + h + 1.4); g.lineTo(x, v.oy + h + 3); }
  g.stroke();
  // ripples, broken
  g.strokeStyle = 'rgba(106,168,180,0.55)'; g.lineWidth = 1.5 * A; g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const x = v.ox + ((i * 71 + t * 4) % (v.w + 20)) - 10, y = v.oy + 4 + (i % 4) * 3.4;
    g.moveTo(x, y); g.lineTo(x + 5, y);
  }
  g.stroke();
  // bicycles riding along it, upside down (wheels up), at their own speeds
  for (let i = 0; i < 4; i++) {
    const x = v.ox + ((i * 97 + t * (14 + i * 3)) % (v.w + 30)) - 15;
    bikeUpsideDown(g, x, v.oy + 2.6, i);
  }
}
function bikeUpsideDown(g, x, y, i) {
  const frame = ['#C8483C', '#FFCE58', '#2F6E66', '#FFFDF2'][i % 4];
  g.strokeStyle = '#1B2742'; g.lineWidth = 1.5 * A;
  g.beginPath(); g.arc(x + 2.6, y + 2.6, 2.4, 0, TAU); g.arc(x + 12.4, y + 2.6, 2.4, 0, TAU); g.stroke();
  g.strokeStyle = frame; g.lineWidth = 1.8 * A; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x + 2.6, y + 2.6); g.lineTo(x + 6.4, y + 6.4); g.lineTo(x + 10.6, y + 6.4); g.lineTo(x + 12.4, y + 2.6);
  g.moveTo(x + 6.4, y + 6.4); g.lineTo(x + 7.6, y + 2.6); g.lineTo(x + 2.6, y + 2.6);
  g.moveTo(x + 10.6, y + 6.4); g.lineTo(x + 11.2, y + 8.4);
  g.stroke();
  // the rider, hanging below: a small figure, head down
  g.fillStyle = '#344F68'; rrect(g, x + 6, y + 6.4, 2.6, 4, 1); g.fill();
  g.fillStyle = '#D9A070'; g.beginPath(); g.arc(x + 7.3, y + 11.6, 1.3, 0, TAU); g.fill();
}

// ── Tangier: across the strait, the white town where Spain should be ──
function farShore(g, t) {
  const y = 15 * TILE + 4;
  g.fillStyle = 'rgba(30,60,90,0.25)';
  g.fillRect(0, y - 0.4, 17 * TILE, 1.4);
  for (let i = 0; i < 17; i++) {
    const h = 5 + Math.floor(hash(i, 5) * 7), w = 9 + hash(i, 6) * 4;
    const x = i * TILE + 1.5 + hash(i, 7) * 2;
    g.fillStyle = lin(g, x, 0, x + w, 0, ['#FFFDF2', '#F4EFE4', '#D8CFC0']);
    g.fillRect(x, y - h, w, h);
    g.fillStyle = '#E8E0D2'; g.fillRect(x - 0.4, y - h - 0.8, w + 0.8, 0.9);
    g.fillStyle = '#197E82'; rrect(g, x + w * 0.35, y - h + 1.8, 1.8, 2.2, 0.8); g.fill();
    if (hash(i, 8) > 0.55) { g.fillStyle = '#2A6F9A'; rrect(g, x + w * 0.7, y - 3, 1.6, 3, 0.7); g.fill(); }
    if (i === 8) {
      // the minaret
      g.fillStyle = lin(g, x + 3, 0, x + 6, 0, ['#FFFDF2', '#F0E6D2', '#CFC2AE']);
      g.fillRect(x + 3, y - h - 9, 3.4, 9);
      g.fillStyle = '#197E82'; g.fillRect(x + 3, y - h - 9, 3.4, 0.9);
    }
  }
}

// ── New York: the ball, still, on the dark court ──
function ball(g, bx, by, t) {
  const cx = bx * TILE + 8, cy = by * TILE + 9 - Math.abs(Math.sin(t * 1.5)) * 0.6;
  g.fillStyle = 'rgba(20,36,60,0.43)';
  g.beginPath(); g.ellipse(bx * TILE + 8, by * TILE + 13.4, 4.4, 1.2, 0, 0, TAU); g.fill();
  const gr = g.createRadialGradient(cx - 1.4, cy - 1.6, 0.4, cx, cy, 4.4);
  gr.addColorStop(0, '#F29A58'); gr.addColorStop(0.54, '#D8743A'); gr.addColorStop(1, '#8E4420');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 4.2, 0, TAU); g.fill();
  g.strokeStyle = '#4E2A14'; g.lineWidth = 1.5 * A;
  g.beginPath(); g.moveTo(cx - 4.1, cy); g.lineTo(cx + 4.1, cy); g.stroke();
  g.beginPath(); g.moveTo(cx, cy - 4.1); g.lineTo(cx, cy + 4.1); g.stroke();
  g.beginPath(); g.ellipse(cx - 4.6, cy, 2.6, 3.4, 0, -1.1, 1.1); g.stroke();
  g.beginPath(); g.ellipse(cx + 4.6, cy, 2.6, 3.4, 0, Math.PI - 1.1, Math.PI + 1.1); g.stroke();
}

/** The boarding pass lying on the ground (the world map, chapter 6). */
function boardingPass(g, x, y) {
  g.fillStyle = 'rgba(20,36,60,0.3)'; rrect(g, x + 0.6, y + 1.4, 11, 6.4, 0.8); g.fill();
  g.save(); g.translate(x + 5.5, y + 3.6); g.rotate(-0.08); g.translate(-5.5, -3.6);
  g.fillStyle = '#FFF6DC'; rrect(g, 0, 0, 11, 6.4, 0.8); g.fill();
  g.fillStyle = '#A04736'; rrect(g, 0, 0, 11, 1.3, 0.6); g.fill();
  g.strokeStyle = '#B5814C'; g.lineWidth = 0.9 * A; g.setLineDash([0.6, 0.6]);
  g.beginPath(); g.moveTo(8, 1.4); g.lineTo(8, 6.2); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#614039'; g.lineWidth = 1.2 * A;
  g.beginPath(); g.moveTo(1.4, 3); g.lineTo(5.6, 3); g.moveTo(1.4, 4.6); g.lineTo(4.4, 4.6); g.stroke();
  g.restore();
}

export function createDreamDecor({ crossing = () => null } = {}) {
  let opts = { fridge: false, ball: false };
  const decor = {
    set(o = {}) { opts = { ...opts, ...o }; },

    ground(g, v, t) {
      if (v.map === 'house' && opts.fridge) {
        // the fridge is lit from inside: a cool pool on the floor in front
        // of it and a line of light at the door seam (no halo in the air)
        const a = 0.2 + 0.05 * Math.sin(t * 1.4);
        const cx = 10 * TILE + 8, cy = 3 * TILE + 3;
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 14);
        gr.addColorStop(0, `rgba(156,240,250,${a.toFixed(3)})`); gr.addColorStop(0.45, `rgba(156,240,250,${(a * 0.5).toFixed(3)})`); gr.addColorStop(1, 'rgba(156,240,250,0)');
        g.save(); g.translate(cx, cy); g.scale(1, 0.45); g.translate(-cx, -cy);
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 14, 0, TAU); g.fill();
        g.restore();
      }
      if (v.map === 'dream_coxbay') starSky(g, v, 4, t);
      if (v.map === 'dream_hopewell') {
        lighthouse(g, HOPEWELL_LIGHT.x * TILE, HOPEWELL_LIGHT.y * TILE);
        // the car drives itself along the seabed road, back and forth
        const span = 12 * TILE;
        const u = (t * 22) % (span * 2);
        seabedCar(g, TILE + (u < span ? u : span * 2 - u), 18 * TILE + 3, t);
      }
      if (v.map === 'arena' && opts.ball) ball(g, NEWYORK_DREAM.ball.x, NEWYORK_DREAM.ball.y, t);
    },

    figures(t, map) {
      if (map === 'dream_hopewell') return [{ id: 'dream_fate', look: 'fate', dir: 'down', x: HOPEWELL_LIGHT.x, y: HOPEWELL_LIGHT.y - 1, frame: 0 }];
      if (map === 'dream_amsterdam') {
        const st = crossing();
        const last = st && fateBridge(st.graph, st.used);
        if (last) return [{ id: 'dream_fate', look: 'fate', dir: 'down', ...last, frame: 0 }];
      }
      return [];
    },

    air(g, v, t) {
      if (v.map === 'dream_coxbay') {
        // whales swim the sky; Fate, a small figure on the horizon
        for (let k = 0; k < 3; k++) {
          const w = COXBAY_ROWS[0].length * TILE + 80;
          const x = ((t * (9 + k * 4) + k * 260) % w) - 60;
          whale(g, x, 14 + k * 17 + Math.sin(t * 0.7 + k) * 3, k === 1 ? 1.5 : 0.95, t + k);
        }
        farFigure(g, 40 * TILE + 8, 4 * TILE + 1);
      }
      if (v.map === 'dream_hopewell') {
        seaOverhead(g, v, t);
      }
      if (v.map === 'dream_tangier') farShore(g, t);
    },

    top(g, v, t) {
      if (v.map === 'world' && opts.pass) boardingPass(g, opts.pass.x * TILE + 2.5, opts.pass.y * TILE + 5);
      if (v.map === 'dream_amsterdam') canalOverhead(g, v, t);
    },
  };
  return decor;
}
