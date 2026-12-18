// ═══════════════════════════════════════════════
// PIXELART BUILDINGS — Style A (Emerald / HeartGold Crisp)
// ALL 14 generic building styles + ALL 21 iconic world landmarks
// at crisp 2× resolution (b.w * 32 × b.h * 32).
//
// Strict Style A rules:
//  - Pure integer pixel grid ONLY (R, P, disc, dither, pxLine, ring).
//  - Zero ctx.arc, bezierCurveTo, smooth gradients, or blur.
//  - Night window glow rects ALWAYS stored in logical 16-unit coords (÷ HI).
// ═══════════════════════════════════════════════

import { makeCanvas } from '../sprites.js';
import {
  HI, HI_TILE, OUT_DARK,
  painter, disc, dither, pxLine, ring, outline, hiTint, loTint,
} from './primitives.js';

// Register a night-glow rect in logical 16-unit world coordinates
function addGlow(wins, x, y, w, h) {
  wins.push({ x: x / HI, y: y / HI, w: w / HI, h: h / HI });
}

// Approved Style A multi-pane pixel window with mullions, sill, and sky reflection
function hiWin(p, wins, x, y, w, h, frame = '#e8dec8', glass = '#5894d4') {
  p.R(x - 1, y - 1, w + 2, h + 2, frame);
  p.R(x - 2, y + h + 1, w + 4, 2, loTint(frame, 0.2)); // sill
  p.R(x, y, w, h, glass);
  p.R(x, y, w, 2, loTint(glass, 0.25)); // lintel shade
  p.P(x + 1, y + 2, '#d8f2ff');
  p.P(x + 2, y + 1, '#ffffff');
  if (w >= 8) {
    const mx = x + Math.floor(w / 2);
    const my = y + Math.floor(h / 2);
    p.R(mx, y, 1, h, frame);
    p.R(x, my, w, 1, frame);
  }
  addGlow(wins, x, y, w, h);
}

// Pointed / rounded Gothic or Moorish arched pixel window
function hiArchWin(p, wins, x, y, w, h, frame = '#c8b89a', glass = '#4a6898') {
  p.R(x - 1, y + 2, w + 2, h - 1, frame);
  p.R(x, y, w, 3, frame);
  p.R(x + 1, y - 1, Math.max(1, w - 2), 2, frame);
  p.R(x - 2, y + h + 1, w + 4, 2, loTint(frame, 0.22));
  p.R(x, y + 2, w, h - 2, glass);
  p.R(x + 1, y + 1, Math.max(1, w - 2), 2, glass);
  p.R(x + 1, y + 1, Math.max(1, w - 2), 1, loTint(glass, 0.26));
  if (w >= 4) p.P(x + 1, y + 3, '#d8f2ff');
  if (w >= 6) {
    const mx = x + Math.floor(w / 2);
    p.R(mx, y + 1, 1, h - 1, frame);
  }
  addGlow(wins, x, y + 1, w, h - 1);
}

// Approved Style A recessed paneled door with brass knob & stone step
function hiDoor(p, x, y, w, h, col = '#6e4224') {
  p.R(x - 1, y - 1, w + 2, h + 1, '#2c1e16');
  p.R(x, y, w, h, col);
  p.R(x + 1, y + 1, w - 2, Math.floor(h * 0.4), hiTint(col, 0.16));
  p.R(x + 2, y + 2, w - 4, Math.floor(h * 0.3), loTint(col, 0.14));
  p.R(x + 2, y + Math.floor(h * 0.55), w - 4, Math.floor(h * 0.32), loTint(col, 0.14));
  p.R(x + w - 3, y + Math.floor(h * 0.55), 2, 2, '#f4c848');
  p.R(x - 2, y + h, w + 4, 2, '#c8c0b4');
}

// Approved Style A shingled pitched roof
function shingleRoof(p, x, y, w, h, base, hi, lo) {
  p.R(x, y, w, h, base);
  p.R(x, y, w, 3, hi);
  for (let ry = y + 4; ry < y + h - 2; ry += 4) {
    p.R(x, ry, w, 1, lo);
    const off = ((ry / 4) & 1) * 4;
    for (let rx = x + off; rx < x + w - 2; rx += 8) {
      p.R(rx, ry - 3, 1, 3, lo);
      p.R(rx + 2, ry - 2, 3, 1, hi);
    }
  }
  p.R(x, y + h - 2, w, 2, loTint(lo, 0.25));
}

// Scalloped terracotta barrel-tile Mediterranean roof
function terracottaRoof(p, x, y, w, h, base = '#cf6838', hi = '#e88856', lo = '#964422') {
  p.R(x, y, w, h, base);
  p.R(x + 1, y, w - 2, 2, hi);
  for (let rx = x + 2; rx < x + w - 1; rx += 4) {
    p.R(rx, y + 2, 1, h - 3, lo);
    p.R(rx + 1, y + 2, 1, h - 4, hi);
  }
  for (let ry = y + 5; ry < y + h - 2; ry += 4) {
    p.R(x, ry, w, 1, lo);
  }
  // Scalloped eaves fringe
  p.R(x - 1, y + h - 2, w + 2, 2, loTint(lo, 0.22));
  for (let rx = x; rx < x + w - 1; rx += 4) {
    p.R(rx, y + h - 1, 2, 1, base);
  }
}

// Running-bond brick wall helper
function brickWall(p, x, y, w, h, base, hi, lo) {
  p.R(x, y, w, h, base);
  for (let ry = y + 3; ry < y + h - 1; ry += 4) {
    p.R(x, ry, w, 1, lo);
    const off = ((ry / 4) & 1) * 4;
    for (let rx = x + off; rx < x + w - 2; rx += 8) {
      p.R(rx, ry - 3, 1, 3, lo);
      if ((rx + ry) % 16 === 0) p.R(rx + 2, ry - 2, 3, 2, hi);
      else if ((rx + ry) % 12 === 0) p.R(rx + 2, ry - 2, 3, 2, loTint(base, 0.14));
    }
  }
}

// Ashlar stone masonry helper
function ashlarWall(p, x, y, w, h, base, hi, lo, stepY = 8, stepX = 16) {
  p.R(x, y, w, h, base);
  p.R(x, y, w, 2, hi);
  for (let ry = y + stepY; ry < y + h - 2; ry += stepY) {
    p.R(x, ry, w, 1, lo);
    const off = (Math.floor(ry / stepY) & 1) * Math.floor(stepX / 2);
    for (let rx = x + off; rx < x + w - 2; rx += stepX) {
      p.R(rx, ry - stepY + 1, 1, stepY - 1, lo);
    }
  }
}

// Pixel dome with sunlit left crescent, ribbed seams & gold finial
function copperDome(p, cx, baseY, rx, ry, base = '#468868', hi = '#68b28e', lo = '#2a5a44', finial = '#f4c840') {
  for (let dy = 0; dy <= ry; dy++) {
    const t = dy / Math.max(1, ry);
    const half = Math.max(1, Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t))));
    const y = baseY - dy;
    p.R(cx - half, y, half * 2, 1, base);
    // Sunlit left crescent
    const hl = Math.max(1, Math.floor(half * 0.55));
    p.R(cx - half + 1, y, hl, 1, hi);
    // Shaded right edge
    const sh = Math.max(1, Math.floor(half * 0.42));
    p.R(cx + half - sh, y, sh, 1, lo);
    // Center vertical rib
    if (half >= 4 && dy < ry - 1) p.P(cx, y, lo);
  }
  p.R(cx - rx - 1, baseY, rx * 2 + 2, 2, lo);
  // Cupola lantern & finial
  if (finial) {
    p.R(cx - 2, baseY - ry - 3, 4, 3, base);
    p.R(cx - 1, baseY - ry - 6, 2, 4, finial);
    p.P(cx, baseY - ry - 7, '#fff6b8');
  }
}

// Tall Romano-Byzantine ovoid dome (Sacré-Cœur)
function ovoidDome(p, cx, baseY, rx, ry, base = '#f4f0e8', hi = '#ffffff', mid = '#dcd5c8', lo = '#b8b0a0') {
  for (let dy = 0; dy <= ry; dy++) {
    const t = dy / Math.max(1, ry);
    // Elongated pointed ovoid curve
    const half = Math.max(1, Math.round(rx * Math.pow(Math.max(0, 1 - Math.pow(t, 1.85)), 0.52)));
    const y = baseY - dy;
    p.R(cx - half, y, half * 2, 1, base);
    // Sunlit left curve
    if (half >= 3) p.R(cx - half + 1, y, Math.max(1, Math.floor(half * 0.45)), 1, hi);
    // Shaded right curve
    if (half >= 3) {
      const sw = Math.max(1, Math.floor(half * 0.45));
      p.R(cx + half - sw, y, sw, 1, mid);
      p.R(cx + half - Math.max(1, Math.floor(sw * 0.45)), y, Math.max(1, Math.floor(sw * 0.45)), 1, lo);
    }
    // Delicate vertical dome ribs
    if (half >= 6 && dy < ry - 2) {
      p.P(cx - Math.floor(half * 0.5), y, mid);
      p.P(cx, y, mid);
      p.P(cx + Math.floor(half * 0.5), y, lo);
    }
  }
  // Lantern cupola & cross
  const topY = baseY - ry;
  p.R(cx - 3, topY - 4, 6, 4, base);
  p.R(cx - 1, topY - 3, 2, 3, '#6e6a62');
  p.R(cx - 2, topY - 6, 4, 2, mid);
  p.R(cx - 1, topY - 9, 2, 4, lo);
  p.R(cx - 2, topY - 8, 4, 1, lo);
}

// ═══════════════════════════════════════════════
// GENERIC BUILDING STYLES (ALL 14)
// ═══════════════════════════════════════════════

function drawNA(p, wins, W, H, v, isSurf) {
  // Preserve approved Style A palette & layout from pixelart.js
  const ROOFS = [
    ['#bc3e34', '#da5c4e', '#862622'],
    ['#365da4', '#547ec8', '#223e72'],
    ['#3a7c52', '#569c6e', '#265638'],
    ['#8a5a32', '#aa784c', '#5e3c20'],
  ];
  const WALLS = ['#f2e6cf', '#e4ecf4', '#f4dcba', '#e8e4da'];
  const [roof, rHi, rLo] = isSurf ? ['#349692', '#50b6b0', '#206a68'] : ROOFS[v % 4];
  const wall = isSurf ? '#deb880' : WALLS[v % 4];
  const wallSh = loTint(wall, 0.14);
  const rh = Math.floor(H * 0.46);

  // Main facade with clapboard siding
  p.R(4, rh, W - 8, H - rh - 2, wall);
  for (let y = rh + 4; y < H - 4; y += 4) p.R(4, y, W - 8, 1, wallSh);
  // Corner trim boards & foundation plinth
  p.R(4, rh, 3, H - rh - 2, hiTint(wall, 0.35));
  p.R(W - 7, rh, 3, H - rh - 2, wallSh);
  p.R(4, H - 6, W - 8, 4, '#8c867c');
  p.R(4, rh, W - 8, 4, 'rgba(20,24,38,0.22)'); // eaves shadow

  // Pitched shingled roof
  p.R(2, 6, W - 4, rh - 5, roof);
  shingleRoof(p, 2, 6, W - 4, rh - 4, roof, rHi, rLo);

  // Brick chimney (non-surfshack)
  if (!isSurf) {
    p.R(W - 20, 2, 10, 14, '#9a4636');
    p.R(W - 21, 1, 12, 3, '#6c3024');
    p.R(W - 19, 5, 3, 2, '#bc5e4a');
    p.R(W - 15, 9, 3, 2, '#bc5e4a');
  }

  // Front door & framed multi-pane windows
  const dw = 12, dh = 20;
  hiDoor(p, Math.floor(W / 2 - dw / 2), H - dh - 2, dw, dh, isSurf ? '#5e3c20' : '#724426');
  const wy = rh + 10;
  if (W >= 80) {
    hiWin(p, wins, 12, wy, 14, 14, '#ffffff', '#62a4dc');
    hiWin(p, wins, W - 26, wy, 14, 14, '#ffffff', '#62a4dc');
    if (!isSurf) {
      p.R(9, wy - 1, 3, 16, rLo);
      p.R(27, wy - 1, 3, 16, rLo);
      p.R(W - 29, wy - 1, 3, 16, rLo);
      p.R(W - 11, wy - 1, 3, 16, rLo);
    }
  } else {
    hiWin(p, wins, 8, wy, 10, 12, '#ffffff', '#62a4dc');
    hiWin(p, wins, W - 18, wy, 10, 12, '#ffffff', '#62a4dc');
  }
  if (isSurf) {
    // Leaning colorful surfboards on porch
    p.R(W - 18, wy + 2, 6, 22, '#ee6444');
    p.R(W - 16, wy + 3, 2, 20, '#fff2d8');
    p.R(12, wy + 2, 6, 22, '#4ea8ea');
    p.R(14, wy + 3, 2, 20, '#fff2d8');
  }
}

function drawBrick(p, wins, W, H, v) {
  const palettes = [
    ['#a84c38', '#c6664e', '#7e3426'],
    ['#963e34', '#b6584a', '#6c2822'],
    ['#b45c3c', '#d27854', '#864028'],
  ];
  const [base, hi, lo] = palettes[v % 3];
  // Running-bond brick facade
  brickWall(p, 3, 11, W - 6, H - 13, base, hi, lo);
  // Corner stone quoins
  for (let y = 14; y < H - 8; y += 8) {
    p.R(3, y, 3, 4, '#d8d0c2');
    p.R(W - 6, y + 4, 3, 4, '#b8b0a2');
  }
  // Stone foundation plinth
  p.R(3, H - 7, W - 6, 5, '#8a8680');
  p.R(3, H - 7, W - 6, 1, '#b6b0a6');
  // Parapet cornice roof with dentil molding
  p.R(1, 2, W - 2, 9, '#4c342e');
  p.R(2, 2, W - 4, 2, '#6e4e44');
  p.R(1, 9, W - 2, 3, '#382420');
  for (let x = 4; x < W - 4; x += 6) p.R(x, 10, 3, 2, '#c8beb0');
  // Multi-story stone-linteled windows
  const cols = Math.max(2, Math.floor((W - 12) / 20));
  const spacing = Math.floor((W - 14) / cols);
  const startX = Math.floor((W - (cols - 1) * spacing - 10) / 2);
  for (let ry = 18; ry < H - 26; ry += 22) {
    for (let k = 0; k < cols; k++) {
      const wx = startX + k * spacing;
      p.R(wx - 2, ry - 3, 14, 2, '#d8d0c2'); // stone lintel
      hiWin(p, wins, wx, ry, 10, 12, '#eae2d4', '#5686c0');
    }
  }
  // Paneled doorway with fanlight transom
  const dx = Math.floor(W / 2 - 6);
  p.R(dx - 2, H - 25, 16, 4, '#d8d0c2');
  p.R(dx + 1, H - 24, 10, 2, '#6ca4d8');
  hiDoor(p, dx, H - 21, 12, 19, '#563424');
}

function drawStone(p, wins, W, H) {
  // Approved Style A stone building from pixelart.js with crisp ashlar detail
  ashlarWall(p, 2, 8, W - 4, H - 10, '#9696a0', '#b0b2bc', '#787a86', 8, 16);
  p.R(2, H - 6, W - 4, 4, '#70727e');
  p.R(0, 2, W, 8, '#464a5c');
  p.R(1, 2, W - 2, 2, '#62687e');
  p.R(1, 9, W - 2, 2, '#303444');
  const cols = Math.max(1, Math.floor((W - 8) / 16));
  for (let r = 0; r * 18 + 14 < H - 24; r++) {
    for (let k = 0; k < cols; k++) {
      const wx = 6 + k * 16 + Math.floor((W - 8 - cols * 16) / 2);
      hiWin(p, wins, wx, 14 + r * 18, 8, 10, '#f0ece4', '#5688c6');
    }
  }
  hiDoor(p, Math.floor(W / 2 - 5), H - 20, 10, 18, '#5a3a2a');
}

function drawHaussmann(p, wins, W, H) {
  const lime = '#ebe0c6', limeH = '#f8f1e2', limeD = '#cbbca0';
  const zinc = '#526480', zincH = '#748aa8', zincD = '#344258';
  // Limestone facade with rusticated base
  p.R(3, 16, W - 6, H - 18, lime);
  p.R(3, 16, 3, H - 18, limeH);
  p.R(W - 6, 16, 3, H - 18, limeD);
  for (let y = 20; y < H - 4; y += 6) p.R(3, y, W - 6, 1, loTint(lime, 0.08));
  // Ground-floor heavier rustication
  for (let y = H - 22; y < H - 4; y += 4) p.R(3, y, W - 6, 1, limeD);
  // Zinc mansard roof with standing seams
  p.R(1, 5, W - 2, 12, zinc);
  p.R(3, 3, W - 6, 3, zincH);
  for (let x = 6; x < W - 4; x += 6) p.R(x, 5, 1, 11, zincD);
  p.R(1, 15, W - 2, 2, limeH); // carved stone cornice
  p.R(1, 17, W - 2, 1, limeD);
  // Protruding attic dormer windows (lucarnes)
  for (let x = 10; x < W - 14; x += 22) {
    p.R(x - 1, 1, 12, 11, zincD);
    p.R(x, 2, 10, 9, lime);
    p.R(x + 2, 4, 6, 6, '#7cb4e2');
    p.P(x + 3, 5, '#ffffff');
    addGlow(wins, x + 2, 4, 6, 6);
  }
  // Tall French windows across main stories
  const cols = Math.max(2, Math.floor((W - 14) / 20));
  const step = Math.floor((W - 14) / cols);
  const x0 = Math.floor((W - (cols - 1) * step - 10) / 2);
  const rows = H >= 84 ? [22, 46] : [22];
  for (const ry of rows) {
    for (let k = 0; k < cols; k++) {
      hiWin(p, wins, x0 + k * step, ry, 10, 14, '#f6efe0', '#5a88c2');
    }
    // Continuous Parisian wrought-iron balcony railing
    const by = ry + 11;
    p.R(3, by, W - 6, 1, '#242836');
    p.R(3, by + 4, W - 6, 2, limeD);
    for (let bx = 5; bx < W - 5; bx += 3) p.R(bx, by + 1, 1, 3, '#2c3244');
  }
  // Porte-cochère arched wooden double doors
  const dx = Math.floor(W / 2 - 7);
  p.R(dx - 2, H - 24, 18, 22, limeD);
  p.R(dx, H - 22, 14, 20, '#4c3424');
  p.R(dx + 2, H - 23, 10, 2, '#4c3424');
  p.R(dx + 6, H - 22, 2, 20, '#2c1c14');
  p.R(dx + 2, H - 19, 3, 6, '#644632');
  p.R(dx + 9, H - 19, 3, 6, '#644632');
  p.P(dx + 5, H - 11, '#f0c848');
  p.P(dx + 8, H - 11, '#f0c848');
}

function drawGlass(p, wins, W, H, v) {
  const palettes = [
    ['#5488bc', '#8cc2ec', '#2e4e72', '#3c5e84'],
    ['#468c9a', '#7ec4ce', '#26525e', '#346674'],
    ['#4a72a8', '#82ace0', '#28426a', '#365682'],
  ];
  const [glass, glint, frame, spandrel] = palettes[v % 3];
  // Mechanical rooftop penthouse + steel parapet
  p.R(Math.floor(W * 0.22), 2, Math.floor(W * 0.56), 6, frame);
  p.R(Math.floor(W * 0.25), 3, Math.floor(W * 0.5), 2, '#7a94b4');
  p.R(W - 14, 0, 2, 8, '#8a9eb6'); // rooftop spire
  p.P(W - 14, 0, '#e8443c');
  // Main curtain-wall steel body
  p.R(3, 8, W - 6, H - 10, frame);
  p.R(2, 7, W - 4, 3, spandrel);
  p.R(3, 7, W - 6, 1, glint);
  // Curtain-wall glass floor bands
  const cols = Math.max(2, Math.floor((W - 10) / 14));
  const cw = Math.floor((W - 10 - (cols - 1) * 2) / cols);
  const startX = Math.floor((W - (cols * cw + (cols - 1) * 2)) / 2);
  for (let ry = 13; ry < H - 24; ry += 14) {
    // Steel spandrel divider
    p.R(3, ry - 3, W - 6, 3, spandrel);
    for (let k = 0; k < cols; k++) {
      const gx = startX + k * (cw + 2);
      p.R(gx, ry, cw, 10, glass);
      p.R(gx, ry, cw, 2, loTint(glass, 0.2));
      // Crisp diagonal sky reflections across panes
      for (let i = 0; i < Math.min(cw - 2, 7); i++) {
        p.P(gx + 1 + i, ry + 7 - i, glint);
        if (i < cw - 3) p.P(gx + 2 + i, ry + 8 - i, '#c8ecff');
      }
      if ((ry + k * 7) % 3 === 0) dither(p, gx, ry + 5, cw, 5, loTint(glass, 0.14), 2);
      addGlow(wins, gx, ry, cw, 10);
    }
  }
  // Recessed sleek lobby & steel canopy
  const lx = Math.floor(W / 2 - 10);
  p.R(3, H - 22, W - 6, 20, '#2c3c52');
  p.R(lx - 4, H - 22, 28, 3, '#889cb4');
  p.R(lx - 4, H - 22, 28, 1, '#d0e0f0');
  p.R(lx, H - 18, 20, 16, '#1c2a3c');
  p.R(lx + 2, H - 17, 7, 14, '#4e84b8');
  p.R(lx + 11, H - 17, 7, 14, '#4e84b8');
  p.P(lx + 3, H - 15, '#c8ecff');
  p.P(lx + 12, H - 15, '#c8ecff');
}

function drawDutch(p, wins, W, H, v) {
  const walls = ['#8c4832', '#c47238', '#385c4c', '#2e406c'];
  const wall = walls[v % 4];
  const wallH = hiTint(wall, 0.18);
  const wallD = loTint(wall, 0.24);
  const trim = '#f6f2e8';

  // Stepped Amsterdam gable (trapgevel)
  p.R(4, 18, W - 8, H - 20, wall);
  p.R(10, 12, W - 20, 6, wall);
  p.R(16, 7, W - 32, 5, wall);
  p.R(22, 3, W - 44, 4, wall);
  // Subtle brick/clapboard horizontal lines & shading
  for (let y = 22; y < H - 4; y += 4) p.R(4, y, W - 8, 1, wallD);
  p.R(4, 18, 2, H - 20, wallH);
  p.R(W - 6, 18, 2, H - 20, wallD);

  // Crisp white sandstone coping along every gable step
  p.R(4, 17, 7, 2, trim);
  p.R(W - 11, 17, 7, 2, trim);
  p.R(10, 11, 7, 2, trim);
  p.R(W - 17, 11, 7, 2, trim);
  p.R(16, 6, 7, 2, trim);
  p.R(W - 23, 6, 7, 2, trim);
  p.R(21, 2, W - 42, 2, trim);

  // Hoist beam (hijsbalk) & hook + attic window
  const cx = Math.floor(W / 2);
  p.R(cx - 1, 5, 3, 3, '#3c2a1e');
  p.P(cx, 8, '#1e2028');
  p.R(cx - 4, 10, 8, 6, trim);
  p.R(cx - 3, 11, 6, 4, '#3e5c7c');
  p.P(cx - 2, 12, '#c8e8ff');

  // Tall white-mullioned canal windows
  hiWin(p, wins, 10, 23, 10, 12, trim, '#486c92');
  hiWin(p, wins, W - 20, 23, 10, 12, trim, '#486c92');
  if (W >= 64) {
    hiWin(p, wins, 10, 42, 9, 11, trim, '#486c92');
  }
  // Canal door + tiny stone stoop & iron rail
  const dx = W >= 64 ? W - 22 : Math.floor(W / 2 - 5);
  hiDoor(p, dx, H - 20, 11, 18, '#282c34');
  p.R(4, H - 5, W - 8, 3, '#6e6a64');
}

function drawMediterranean(p, wins, W, H, v, style) {
  const walls = style === 'med'
    ? ['#fcfaf4', '#f6f1e6', '#ffffff', '#f2ece0']
    : style === 'italian'
      ? ['#f0be4a', '#de663a', '#ec9a98', '#e69846']
      : ['#f2b878', '#f0c6b4', '#f4dca0', '#e8a686'];
  const wall = walls[v % 4];
  const wallH = hiTint(wall, 0.16);
  const wallD = loTint(wall, 0.16);
  const shutter = style === 'med' ? '#2e6ec8' : style === 'italian' ? '#388246' : '#3c8852';
  const shutterD = loTint(shutter, 0.25);

  // Main stucco facade
  p.R(4, 16, W - 8, H - 18, wall);
  p.R(4, 16, 2, H - 18, wallH);
  p.R(W - 6, 16, 2, H - 18, wallD);
  p.R(4, 16, W - 8, 3, 'rgba(24,20,28,0.18)'); // eaves shadow

  // Italian corner stone quoins
  if (style === 'italian') {
    for (let y = 20; y < H - 8; y += 8) {
      p.R(4, y, 4, 4, '#f0e6d2');
      p.R(W - 8, y + 4, 4, 4, '#d4c6ae');
    }
  }
  // Med cobbled whitewash base trim
  if (style === 'med') p.R(4, H - 6, W - 8, 4, '#e4dccb');
  else p.R(4, H - 5, W - 8, 3, loTint(wall, 0.26));

  // Terracotta barrel-tile roof
  terracottaRoof(p, 2, 4, W - 4, 13, '#cf6838', '#e88856', '#964422');
  // Italian timber eaves brackets
  if (style === 'italian') {
    for (let x = 8; x < W - 8; x += 10) p.R(x, 17, 2, 2, '#6e4224');
  }

  // Shuttered Mediterranean windows
  const step = W >= 88 ? 24 : 22;
  const cols = Math.max(2, Math.floor((W - 14) / step));
  const x0 = Math.floor((W - (cols - 1) * step - 10) / 2);
  for (let k = 0; k < cols; k++) {
    const wx = x0 + k * step;
    hiWin(p, wins, wx, 23, 9, 11, style === 'med' ? '#e8e2d4' : wallH, '#3a547a');
    // Louvered shutters left & right
    p.R(wx - 4, 22, 3, 13, shutter);
    p.R(wx + 10, 22, 3, 13, shutter);
    for (let sy = 24; sy < 34; sy += 2) {
      p.P(wx - 3, sy, shutterD);
      p.P(wx + 11, sy, shutterD);
    }
    // Potted geranium blooms on sills for Med & Riviera
    if (style === 'med' || style === 'riviera') {
      p.R(wx + 1, 34, 7, 2, '#3a8644');
      p.P(wx + 2, 33, '#e44440');
      p.P(wx + 5, 33, '#f26a5a');
      p.P(wx + 7, 34, '#e44440');
    }
  }

  // Arched / paneled entrance door
  const dx = Math.floor(W / 2 - 5);
  const doorCol = style === 'med' ? '#265eb6' : '#6a3c24';
  if (style === 'italian') {
    p.R(dx - 2, H - 23, 15, 21, '#e8dec8');
    p.R(dx, H - 21, 11, 19, doorCol);
    p.R(dx + 2, H - 22, 7, 2, doorCol);
    p.P(dx + 8, H - 11, '#f4c848');
  } else {
    hiDoor(p, dx, H - 20, 11, 18, doorCol);
  }
}

function drawMoroccan(p, wins, W, H, v) {
  const wall = ['#dfb278', '#f2ece2', '#d6a066'][v % 3];
  const wallH = hiTint(wall, 0.16);
  const wallD = loTint(wall, 0.18);
  const teal = '#329688', cobalt = '#265a8a';

  // Flat-roofed adobe walls
  p.R(3, 8, W - 6, H - 10, wall);
  p.R(3, 8, 2, H - 10, wallH);
  p.R(W - 5, 8, 2, H - 10, wallD);
  // Crenelated merlon battlements along roof
  for (let x = 3; x < W - 4; x += 8) {
    p.R(x, 3, 5, 5, wall);
    p.R(x + 1, 2, 3, 2, wallH);
  }
  p.R(3, 8, W - 6, 2, wallD);
  // Carved stucco geometric frieze band
  for (let x = 5; x < W - 5; x += 4) {
    p.P(x, 12, wallD);
    p.P(x + 2, 13, wallD);
  }
  // Zellige-framed horseshoe doorway
  const cx = Math.floor(W / 2);
  p.R(cx - 9, H - 26, 18, 24, teal);
  dither(p, cx - 8, H - 25, 16, 4, '#f4e8c8', 1);
  p.R(cx - 6, H - 21, 12, 19, cobalt);
  p.R(cx - 4, H - 23, 8, 3, cobalt);
  p.R(cx - 1, H - 21, 2, 19, loTint(cobalt, 0.3));
  // Brass door studs
  p.P(cx - 4, H - 14, '#f4c848');
  p.P(cx + 3, H - 14, '#f4c848');
  p.R(cx - 8, H - 2, 16, 1, '#c8b898');
  // Mashrabiya lattice windows framed in teal zellige
  hiArchWin(p, wins, 8, 17, 7, 10, teal, '#2a3c62');
  hiArchWin(p, wins, W - 15, 17, 7, 10, teal, '#2a3c62');
}

function drawMedina(p, wins, W, H) {
  const earth = '#c89258', earthH = '#e0b078', earthD = '#9c6c3c', earthDD = '#7a5028';
  // Fortified rammed-earth city rampart wall
  p.R(2, 8, W - 4, H - 10, earth);
  p.R(2, 8, W - 4, 2, earthH);
  for (let y = 14; y < H - 4; y += 8) p.R(2, y, W - 4, 1, earthD);
  // Stepped Moorish battlements along top
  for (let x = 2; x < W - 3; x += 10) {
    p.R(x, 3, 6, 5, earth);
    p.R(x + 1, 1, 4, 2, earthH);
    p.R(x + 5, 3, 1, 5, earthD);
  }
  // Monumental Bab (city gate) centered
  const cx = Math.floor(W / 2);
  // Carved ivory stucco alfiz frame
  p.R(cx - 16, H - 44, 32, 42, '#ecd09c');
  p.R(cx - 15, H - 43, 30, 3, '#d4b47c');
  for (let x = cx - 14; x < cx + 14; x += 4) p.P(x, H - 42, earthD);
  // Recessed horseshoe arch gate
  p.R(cx - 11, H - 36, 22, 34, '#462a18');
  p.R(cx - 9, H - 39, 18, 4, '#462a18');
  p.R(cx - 6, H - 41, 12, 2, '#462a18');
  // Studded cedar double doors inside gate
  p.R(cx - 1, H - 36, 2, 34, '#2a180c');
  for (let gy = H - 30; gy < H - 6; gy += 6) {
    p.R(cx - 9, gy, 7, 1, '#684226');
    p.R(cx + 2, gy, 7, 1, '#684226');
    p.P(cx - 5, gy - 2, '#d8b058');
    p.P(cx + 5, gy - 2, '#d8b058');
  }
  // Guard loophole windows flanking the gate
  hiArchWin(p, wins, 10, 20, 6, 10, earthDD, '#ffd890');
  hiArchWin(p, wins, W - 16, 20, 6, 10, earthDD, '#ffd890');
  p.R(2, H - 4, W - 4, 2, earthDD);
}

function drawChalet(p, wins, W, H) {
  const log = '#9c6a3c', logH = '#bc8852', logD = '#744a26';
  const roof = '#643e24', roofD = '#462a18';
  // Timber log cabin facade
  p.R(6, 20, W - 12, H - 22, log);
  for (let y = 22; y < H - 4; y += 4) {
    p.R(6, y, W - 12, 1, logD);
    p.R(7, y + 1, W - 14, 1, logH);
    // Protruding notched corner log ends
    p.R(4, y + 1, 2, 2, logD);
    p.R(W - 6, y + 1, 2, 2, logD);
  }
  p.R(6, H - 6, W - 12, 4, '#88827a'); // stone base

  // Overhanging pitched roof + thick white Alpine snow blanket
  p.R(2, 10, W - 4, 12, roof);
  p.R(6, 6, W - 12, 5, roof);
  p.R(12, 3, W - 24, 4, roof);
  p.R(2, 20, W - 4, 2, roofD);
  // Crisp snowdrift blanket & soft blue-white snow shadow
  p.R(2, 8, W - 4, 6, '#ffffff');
  p.R(6, 4, W - 12, 5, '#ffffff');
  p.R(12, 2, W - 24, 3, '#ffffff');
  p.R(2, 13, W - 4, 2, '#d6e6f6');
  // Sparkling icicles along eaves
  for (let ix = 6; ix < W - 6; ix += 8) {
    p.R(ix, 15, 2, 2, '#e4f2ff');
    p.P(ix, 17, '#ffffff');
  }

  // Warm cozy golden windows + Alpine red geranium flower boxes
  const lx = W >= 80 ? 14 : 11;
  const rx = W >= 80 ? W - 26 : W - 21;
  const ww = W >= 80 ? 12 : 10;
  hiWin(p, wins, lx, 27, ww, 10, '#f0e2c6', '#ffd686');
  hiWin(p, wins, rx, 27, ww, 10, '#f0e2c6', '#ffd686');
  // Geranium boxes beneath windows
  for (const fx of [lx - 1, rx - 1]) {
    p.R(fx, 38, ww + 2, 3, '#6e4222');
    p.R(fx, 36, ww + 2, 2, '#3a8644');
    for (let bx = fx + 1; bx < fx + ww + 1; bx += 3) p.R(bx, 35, 2, 2, '#e43e3e');
  }
  // Heavy Alpine timber door
  hiDoor(p, Math.floor(W / 2 - 5), H - 20, 10, 18, '#5a3418');
}

function drawTerminal(p, wins, W, H) {
  const wall = '#eef2f8', wallD = '#cbd4e0';
  const blue = '#2d5eb4', blueH = '#4a80d8', blueD = '#1c3e7e';
  // Bright architectural terminal facade
  p.R(3, 14, W - 6, H - 16, wall);
  for (let y = 18; y < H - 4; y += 6) p.R(3, y, W - 6, 1, wallD);
  p.R(3, H - 5, W - 6, 3, '#98a2b2');
  // Sweeping maritime blue roof canopy + golden safety fascia
  p.R(1, 5, W - 2, 9, blue);
  p.R(2, 5, W - 4, 2, blueH);
  p.R(1, 13, W - 2, 2, '#f2c23e'); // gold accent stripe
  p.R(1, 15, W - 2, 1, blueD);
  // Illuminated terminal sign block on canopy
  p.R(7, 7, 18, 5, '#ffffff');
  p.R(9, 9, 14, 2, blue);
  // Wide panoramic blue-tinted concourse windows
  for (let wx = 9; wx < W - 14; wx += 18) {
    hiWin(p, wins, wx, 20, 12, 14, '#c4cede', '#6eb8ee');
  }
  // Recessed sliding glass double entrance doors
  const cx = Math.floor(W / 2);
  p.R(cx - 10, H - 22, 20, 3, blue);
  p.R(cx - 8, H - 19, 16, 17, '#284268');
  p.R(cx - 7, H - 18, 6, 15, '#78c2f2');
  p.R(cx + 1, H - 18, 6, 15, '#78c2f2');
  p.P(cx - 6, H - 16, '#ffffff');
  p.P(cx + 2, H - 16, '#ffffff');
  addGlow(wins, cx - 7, H - 18, 14, 15);
}

// ═══════════════════════════════════════════════
// ICONIC WORLD LANDMARKS (ALL 21)
// ═══════════════════════════════════════════════

function drawParliament(p, wins, W, H) {
  // Approved Style A Parliament Hill + Peace Tower (5×4 = 160×128)
  const stone = '#dcd0b4', stoneD = '#bdb090', stoneH = '#f0e8d4';
  const cop = '#468868', copH = '#62aa86', copD = '#2c5e48';
  // Centre Block body
  p.R(4, 60, W - 8, H - 62, stone);
  for (let y = 66; y < H - 6; y += 8) p.R(4, y, W - 8, 1, stoneD);
  p.R(4, H - 8, W - 8, 6, '#9e9482');
  // Oxidized copper steep roof
  shingleRoof(p, 1, 50, W - 2, 12, cop, copH, copD);
  // Gothic lancet window rows
  for (let wx = 10; wx < W - 14; wx += 12) {
    if (wx > W / 2 - 16 && wx < W / 2 + 8) continue;
    hiWin(p, wins, wx, 72, 6, 14, '#b8a888', '#465c80');
    hiWin(p, wins, wx, 94, 6, 12, '#b8a888', '#465c80');
  }
  // Peace Tower rising at center
  const cx = Math.floor(W / 2);
  const tx = cx - 14;
  p.R(tx, 18, 28, H - 20, stone);
  p.R(tx, 18, 3, H - 20, stoneH);
  p.R(tx + 25, 18, 3, H - 20, stoneD);
  // Copper spire roof
  for (let ry = 2; ry < 19; ry++) {
    const half = Math.max(1, Math.floor((ry - 2) * 0.85));
    p.R(cx - half, ry, half * 2, 1, ry % 3 === 0 ? copD : cop);
    p.R(cx - half, ry, Math.max(1, Math.floor(half * 0.5)), 1, copH);
  }
  p.R(cx - 1, 0, 2, 3, '#f2c23e');
  // Canadian flag flying beside Peace Tower spire
  p.R(tx + 24, 4, 1, 14, '#c8ccd4');
  p.R(tx + 25, 4, 8, 5, '#e43c3c');
  p.R(tx + 27, 4, 4, 5, '#ffffff');
  p.R(tx + 28, 6, 2, 2, '#e43c3c');
  // Iconic clock face
  p.R(tx + 6, 24, 16, 16, '#8c8068');
  p.R(tx + 8, 26, 12, 12, '#f8f2dc');
  p.R(tx + 13, 28, 2, 6, '#1e2030');
  p.R(tx + 13, 32, 6, 2, '#1e2030');
  // Belfry arches & grand entrance
  hiWin(p, wins, tx + 9, 46, 10, 14, '#b8a888', '#465c80');
  hiDoor(p, cx - 7, H - 24, 14, 22, '#5a3a26');
}

function drawLegislature(p, wins, W, H) {
  // Victoria BC Parliament Buildings (4×2 = 128×64)
  const stone = '#d0c2a2', stoneH = '#e8dcc2', stoneD = '#a89878';
  const cop = '#468868', copH = '#66ae8a', copD = '#2c5c46';
  const cx = Math.floor(W / 2);

  // Neoclassical sandstone facade
  ashlarWall(p, 4, 24, W - 8, H - 26, stone, stoneH, stoneD, 7, 14);
  p.R(4, H - 6, W - 8, 4, '#9a8e76');
  // Oxidized copper mansard cornice
  p.R(2, 20, W - 4, 5, cop);
  p.R(3, 20, W - 6, 2, copH);
  p.R(2, 24, W - 4, 1, copD);

  // Flanking corner pavilion domes + grand central copper dome
  copperDome(p, 18, 20, 8, 9, cop, copH, copD, '#f4c840');
  copperDome(p, W - 18, 20, 8, 9, cop, copH, copD, '#f4c840');
  // Central dome drum
  p.R(cx - 14, 15, 28, 7, stone);
  p.R(cx - 14, 15, 28, 1, stoneH);
  for (let x = cx - 10; x <= cx + 10; x += 5) p.R(x, 17, 2, 4, '#5a4e3c');
  copperDome(p, cx, 15, 13, 10, cop, copH, copD, '#f4c840');

  // Classical central portico pediment + columns
  p.R(cx - 18, 25, 36, 4, stoneH);
  p.R(cx - 16, 29, 32, H - 31, stoneD);
  for (const px of [cx - 15, cx - 9, cx + 7, cx + 13]) {
    p.R(px, 29, 3, H - 34, stoneH);
    p.R(px + 2, 29, 1, H - 34, stoneD);
  }
  hiDoor(p, cx - 5, H - 19, 10, 17, '#4c3424');

  // Warm harbour-lit wing windows
  for (const wx of [10, 22, 34, W - 42, W - 30, W - 18]) {
    hiWin(p, wins, wx, 32, 7, 12, '#b0a080', '#ffd88c');
  }
  // Iconic Victoria bulb-lit outline sparkle lights along cornice
  for (let lx = 6; lx < W - 5; lx += 6) p.P(lx, 24, '#fff4b8');
}

function drawCnTower(p, wins, W, H) {
  // Toronto CN Tower (1×4 = 32×128)
  const cx = Math.floor(W / 2);
  const conc = '#cfd4dc', concH = '#eef2f6', concD = '#949ca8', concDD = '#6c7482';

  // Concrete tapered shaft + three-leg flaring base
  for (let y = 52; y < H - 2; y++) {
    const t = (y - 52) / (H - 54);
    const half = y > H - 18
      ? Math.round(5 + ((y - (H - 18)) / 16) * 6)
      : Math.round(3.5 + t * 2);
    p.R(cx - half, y, half * 2, 1, conc);
    p.R(cx - half, y, Math.max(1, Math.floor(half * 0.45)), 1, concH);
    p.R(cx + half - Math.max(1, Math.floor(half * 0.4)), y, Math.max(1, Math.floor(half * 0.4)), 1, concD);
    // Vertical glass elevator track slit
    if (y > 56 && y < H - 16) p.R(cx - 1, y, 2, 1, (y & 3) === 0 ? '#9ed4f8' : '#5688b4');
  }
  // Base plinth & dark entrance bay
  p.R(cx - 11, H - 5, 22, 3, concDD);
  p.R(cx - 3, H - 10, 6, 8, '#283444');

  // White ribbed radome donut belly beneath main pod
  p.R(cx - 8, 48, 16, 4, '#e4e8ee');
  p.R(cx - 6, 52, 12, 3, '#c0c6d0');
  for (let rx = cx - 6; rx <= cx + 6; rx += 3) p.R(rx, 49, 1, 3, '#b8bec8');

  // Iconic Main SkyPod + glass observation deck + EdgeWalk rim!
  p.R(cx - 12, 40, 24, 8, '#b4bcc8');
  p.R(cx - 11, 38, 22, 3, concH);
  p.R(cx - 12, 47, 24, 2, concDD);
  // Slanted observation glass wraparound (EdgeWalk glow!)
  p.R(cx - 10, 41, 20, 5, '#4c9ce0');
  p.R(cx - 9, 42, 18, 2, '#9ed8ff');
  for (let gx = cx - 8; gx <= cx + 8; gx += 4) p.R(gx, 41, 1, 5, '#2c547c');
  addGlow(wins, cx - 10, 41, 20, 5);
  // Tiny EdgeWalk safety handrail pixels on top rim
  for (let ex = cx - 10; ex <= cx + 10; ex += 4) p.P(ex, 37, '#e4443c');

  // Upper shaft + Space Deck pod
  p.R(cx - 3, 27, 6, 12, conc);
  p.R(cx - 3, 27, 2, 12, concH);
  p.R(cx + 1, 27, 2, 12, concD);
  p.R(cx - 5, 22, 10, 6, '#aeb6c4');
  p.R(cx - 4, 24, 8, 2, '#7cc0f4');
  addGlow(wins, cx - 4, 24, 8, 2);

  // Slender white-and-red broadcast antenna spire
  p.R(cx - 2, 14, 4, 8, '#e6eaf0');
  p.R(cx - 1, 3, 2, 12, '#f4f6fa');
  p.R(cx - 1, 5, 2, 3, '#e43c38');
  p.R(cx - 1, 11, 2, 3, '#e43c38');
  // Aviation red warning beacon at tip
  p.R(cx - 1, 1, 2, 2, '#ff4840');
  addGlow(wins, cx - 1, 1, 2, 2);
}

function drawBasilica(p, wins, W, H) {
  // Montreal Notre-Dame Basilica (3×3 = 96×96)
  const st = '#a69a8a', stH = '#c2b6a6', stD = '#7e7466';
  const slate = '#445474', slateH = '#60749a', slateD = '#2c3850';
  const cx = Math.floor(W / 2);

  // Central nave wall + Gothic gable
  ashlarWall(p, 22, 32, W - 44, H - 34, st, stH, stD, 8, 12);
  for (let i = 0; i < 8; i++) {
    p.R(26 + i * 2, 32 - i, W - 52 - i * 4, 1, i === 0 ? stH : st);
  }
  p.R(cx - 1, 20, 2, 5, '#f2c23e'); // rooftop cross

  // Twin Gothic Bell Towers left & right
  for (const tx of [4, W - 26]) {
    ashlarWall(p, tx, 12, 22, H - 14, st, stH, stD, 8, 10);
    // Stepped vertical Gothic buttresses
    p.R(tx, 12, 3, H - 14, stH);
    p.R(tx + 19, 12, 3, H - 14, stD);
    // Slate crown roof + corner pinnacles
    p.R(tx + 2, 5, 18, 8, slate);
    p.R(tx + 5, 2, 12, 4, slateH);
    p.R(tx + 15, 5, 5, 8, slateD);
    p.R(tx + 2, 11, 18, 2, slateD);
    p.R(tx + 1, 8, 3, 5, stH);
    p.R(tx + 18, 8, 3, 5, stD);
    p.P(tx + 2, 7, '#f2c23e');
    p.P(tx + 19, 7, '#f2c23e');
    // Belfry glowing Gothic lancet windows
    hiArchWin(p, wins, tx + 6, 19, 10, 14, stD, '#ffd890');
    hiArchWin(p, wins, tx + 7, 42, 8, 12, stD, '#5270a6');
    // Lower tower portal
    p.R(tx + 6, H - 22, 10, 20, '#3e2c22');
    p.R(tx + 8, H - 24, 6, 3, '#3e2c22');
  }

  // Iconic Stained-Glass Rose Window in central nave!
  disc(p, cx, 48, 10, 10, stD);
  disc(p, cx, 48, 8, 8, '#3248a8');
  ring(p, cx, 48, 8, '#8896c8');
  disc(p, cx, 48, 4, 4, '#d8424a');
  disc(p, cx, 48, 2, 2, '#f6d458');
  // Stained-glass spoke petals
  for (const [dx, dy] of [[-6, 0], [6, 0], [0, -6], [0, 6], [-4, -4], [4, -4], [-4, 4], [4, 4]]) {
    p.P(cx + dx, 48 + dy, '#76b4f4');
  }
  addGlow(wins, cx - 8, 40, 16, 16);

  // Grand central Gothic triple portal arch
  p.R(cx - 12, H - 28, 24, 26, stD);
  p.R(cx - 9, H - 24, 18, 22, '#3c2a1e');
  p.R(cx - 6, H - 27, 12, 4, '#3c2a1e');
  p.R(cx - 1, H - 24, 2, 22, '#241810');
  p.R(4, H - 4, W - 8, 2, '#787066');
}

function drawChateau(p, wins, W, H) {
  // Quebec City Château Frontenac (5×4 = 160×128)
  const brick = '#b87850', brickH = '#d6986e', brickD = '#8c5636';
  const cop = '#44947c', copH = '#66baa0', copD = '#2a6452';
  const trim = '#e4d8be';
  const cx = Math.floor(W / 2);

  // Main warm brick chateau body
  brickWall(p, 8, 46, W - 16, H - 48, brick, brickH, brickD);
  // Limestone stringcourses & base plinth
  p.R(8, 46, W - 16, 3, trim);
  p.R(8, 76, W - 16, 2, trim);
  p.R(8, H - 8, W - 16, 6, '#968c7c');

  // Steep green-copper chateau wing roofs
  shingleRoof(p, 4, 30, W - 8, 17, cop, copH, copD);
  shingleRoof(p, 16, 22, W - 32, 10, cop, copH, copD);

  // Towering central keep (Tour Centrale)
  p.R(cx - 20, 22, 40, H - 24, brick);
  brickWall(p, cx - 19, 24, 38, H - 28, brick, brickH, brickD);
  p.R(cx - 20, 22, 3, H - 24, trim);
  p.R(cx + 17, 22, 3, H - 24, '#c4b89e');
  // Steep central chateau spire roof
  for (let ry = 3; ry < 24; ry++) {
    const half = Math.max(2, Math.floor((ry - 3) * 1.05));
    p.R(cx - half, ry, half * 2, 1, ry % 3 === 0 ? copD : cop);
    p.R(cx - half, ry, Math.max(1, Math.floor(half * 0.45)), 1, copH);
  }
  p.R(cx - 1, 1, 2, 3, '#f4c840');

  // Iconic conical corner turrets (tourelles) left & right!
  for (const tx of [14, W - 14]) {
    p.R(tx - 8, 30, 16, H - 32, brick);
    p.R(tx - 8, 30, 3, H - 32, brickH);
    p.R(tx + 5, 30, 3, H - 32, brickD);
    p.R(tx - 9, 30, 18, 2, trim);
    // Pointed green witch-hat turret cone
    for (let ry = 10; ry < 30; ry++) {
      const half = Math.max(1, Math.floor((ry - 10) * 0.55));
      p.R(tx - half, ry, half * 2, 1, ry % 3 === 0 ? copD : cop);
      p.R(tx - half, ry, Math.max(1, Math.floor(half * 0.45)), 1, copH);
    }
    p.R(tx - 1, 7, 2, 4, '#f4c840');
    hiWin(p, wins, tx - 3, 40, 6, 10, trim, '#ffd890');
    hiWin(p, wins, tx - 3, 62, 6, 10, trim, '#ffd890');
  }

  // Dormer windows peeking from green roofs
  for (const dx of [34, 48, W - 54, W - 40]) {
    p.R(dx - 1, 31, 8, 12, copD);
    hiWin(p, wins, dx, 33, 6, 8, copH, '#ffd890');
  }
  // Multi-story warm glowing hotel windows
  for (const wx of [30, 44, W - 52, W - 38]) {
    hiWin(p, wins, wx, 54, 8, 12, trim, '#ffd890');
    hiWin(p, wins, wx, 84, 8, 12, trim, '#ffd890');
  }
  // Central keep windows
  for (const ry of [32, 54, 78]) {
    hiWin(p, wins, cx - 12, ry, 8, 11, trim, '#ffd890');
    hiWin(p, wins, cx + 4, ry, 8, 11, trim, '#ffd890');
  }
  // Grand arched stone porte-cochère entrance
  p.R(cx - 12, H - 28, 24, 26, trim);
  p.R(cx - 8, H - 22, 16, 20, '#462a18');
  p.R(cx - 6, H - 25, 12, 4, '#462a18');
  p.R(cx - 1, H - 22, 2, 20, '#2a160c');
}

function drawLighthouse(p, wins, W, H) {
  // Peggy's Cove / Halifax striped coastal lighthouse (1×3 = 32×96)
  const cx = Math.floor(W / 2);
  // Tapering striped octagonal tower
  for (let y = 24; y < H - 2; y++) {
    const t = (y - 24) / (H - 26);
    const half = Math.round(7 + t * 5.2);
    const redBand = Math.floor((y - 24) / 12) % 2 === 1;
    const base = redBand ? '#e44438' : '#f6f4ee';
    const hi = redBand ? '#f86e5e' : '#ffffff';
    const lo = redBand ? '#a6261e' : '#cdd2dc';
    p.R(cx - half, y, half * 2, 1, base);
    p.R(cx - half, y, Math.max(2, Math.floor(half * 0.42)), 1, hi);
    p.R(cx + half - Math.max(2, Math.floor(half * 0.38)), y, Math.max(2, Math.floor(half * 0.38)), 1, lo);
  }
  // Stone coastal plinth
  p.R(cx - 13, H - 5, 26, 3, '#7e828c');

  // Iron catwalk gallery deck + pixel railing
  p.R(cx - 11, 21, 22, 3, '#343846');
  p.R(cx - 10, 21, 20, 1, '#585e72');
  p.R(cx - 11, 18, 22, 1, '#343846');
  for (let rx = cx - 10; rx <= cx + 10; rx += 4) p.R(rx, 18, 1, 3, '#343846');

  // Octagonal glowing glass lantern room
  p.R(cx - 8, 10, 16, 11, '#2c303e');
  p.R(cx - 7, 11, 14, 9, '#ffe278');
  p.R(cx - 5, 12, 10, 7, '#fff6be');
  p.R(cx - 2, 13, 4, 5, '#ffffff');
  // Iron vertical glass mullions
  p.R(cx - 3, 11, 1, 9, '#343846');
  p.R(cx + 3, 11, 1, 9, '#343846');
  addGlow(wins, cx - 7, 11, 14, 9); // triggers big 70-unit lighthouse halo in renderer!

  // Conical red cupola roof + lightning rod finial
  for (let ry = 3; ry < 10; ry++) {
    const half = Math.max(1, Math.round((ry - 3) * 1.15) + 1);
    p.R(cx - half, ry, half * 2, 1, '#e04034');
    p.R(cx - half, ry, Math.max(1, Math.floor(half * 0.45)), 1, '#f86c5c');
    p.R(cx + half - Math.max(1, Math.floor(half * 0.35)), ry, Math.max(1, Math.floor(half * 0.35)), 1, '#a2241c');
  }
  p.R(cx - 1, 1, 2, 3, '#343846');

  // Mid-tower porthole + timber base door
  p.R(cx - 2, 50, 4, 5, '#343846');
  p.R(cx - 1, 51, 2, 3, '#74b8ec');
  hiDoor(p, cx - 4, H - 17, 8, 15, '#523420');
}

function drawEiffel(p, wins, W, H) {
  // Paris Eiffel Tower (3×5 = 96×160) — pure integer iron pixel latticework & sweeping arches
  const cx = Math.floor(W / 2);
  const iron = '#8a6442', ironH = '#b68c64', ironD = '#5e4028', ironDD = '#3c2818';
  const topY = 16;
  const botY = H - 2;
  const span = botY - topY;
  const outerAt = (y) => {
    const t = Math.max(0, (y - topY) / span);
    return Math.round(3.5 + Math.pow(t, 2.15) * (W * 0.44));
  };

  // Parabolic outer piers + inner leg profiles
  for (let y = topY; y < botY; y++) {
    const out = outerAt(y);
    const legW = y > 108 ? 8 : y > 72 ? 6 : 3;
    // Left pier
    p.R(cx - out, y, legW, 1, iron);
    p.R(cx - out, y, 2, 1, ironH);
    p.R(cx - out + legW - 1, y, 1, 1, ironD);
    // Right pier
    p.R(cx + out - legW, y, legW, 1, iron);
    p.R(cx + out - 2, y, 2, 1, ironD);
    p.R(cx + out - legW, y, 1, 1, ironH);
    // Upper slender shaft solid spine below summit
    if (y < 52 && out <= 7) {
      p.R(cx - out + 2, y, Math.max(1, out * 2 - 4), 1, (y & 2) ? iron : ironD);
    }
  }

  // Crisp open-air iron X-latticework bays between piers!
  const drawTrussBand = (y0, y1) => {
    const o0 = outerAt(y0), o1 = outerAt(y1);
    const w0 = y0 > 108 ? 7 : y0 > 72 ? 5 : 2;
    const w1 = y1 > 108 ? 7 : y1 > 72 ? 5 : 2;
    const lx0 = cx - o0 + w0, rx0 = cx + o0 - w0;
    const lx1 = cx - o1 + w1, rx1 = cx + o1 - w1;
    if (rx0 - lx0 >= 4 && rx1 - lx1 >= 4) {
      pxLine(p, lx0, y0, rx1, y1, iron);
      pxLine(p, rx0, y0, lx1, y1, ironD);
      p.R(lx0, y0, rx0 - lx0, 1, ironH);
    }
  };
  for (let y = 26; y < 70; y += 8) drawTrussBand(y, Math.min(70, y + 8));
  for (let y = 78; y < 106; y += 10) drawTrussBand(y, Math.min(106, y + 10));

  // Decorative semicircular Eiffel base arch (y = 122..158) with open sky beneath!
  const archTop = 122;
  const archSpan = botY - archTop;
  for (let y = archTop; y < botY; y++) {
    const t = (y - archTop) / archSpan;
    const archHalf = Math.round(Math.sqrt(t) * (W * 0.27));
    const out = outerAt(y);
    // Solid latticework spandrel between arch rim and outer legs
    const spW = Math.max(0, out - archHalf - 6);
    if (spW > 0 && y < archTop + 18) {
      dither(p, cx - out + 6, y, spW, 1, ironD, 1);
      dither(p, cx + archHalf, y, spW, 1, ironD, 1);
    }
    // Crisp arch rim band
    p.R(cx - archHalf - 3, y, 3, 1, ironH);
    p.R(cx + archHalf, y, 3, 1, ironD);
  }
  p.R(cx - 10, archTop - 1, 20, 3, iron);
  p.R(cx - 9, archTop - 1, 18, 1, ironH);

  // Masonry base feet
  const footOut = outerAt(botY - 2);
  p.R(cx - footOut - 1, botY - 4, 14, 4, ironDD);
  p.R(cx + footOut - 13, botY - 4, 14, 4, ironDD);

  // Three iconic horizontal observation platforms:
  // 1st floor deck (y = 107..116)
  const f1 = outerAt(110) + 2;
  p.R(cx - f1, 107, f1 * 2, 9, iron);
  p.R(cx - f1, 107, f1 * 2, 2, ironH);
  p.R(cx - f1, 114, f1 * 2, 2, ironDD);
  for (let gx = cx - f1 + 3; gx < cx + f1 - 3; gx += 4) p.R(gx, 110, 2, 3, '#ffe494');
  addGlow(wins, cx - f1 + 3, 110, f1 * 2 - 6, 3);

  // 2nd floor deck (y = 71..78)
  const f2 = outerAt(74) + 2;
  p.R(cx - f2, 71, f2 * 2, 7, iron);
  p.R(cx - f2, 71, f2 * 2, 2, ironH);
  p.R(cx - f2, 77, f2 * 2, 1, ironDD);
  for (let gx = cx - f2 + 2; gx < cx + f2 - 2; gx += 4) p.R(gx, 74, 2, 2, '#ffe494');
  addGlow(wins, cx - f2 + 2, 74, f2 * 2 - 4, 2);

  // Summit belvedere deck (y = 15..22) + broadcast antenna spire (y = 1..15)
  p.R(cx - 6, 15, 12, 7, iron);
  p.R(cx - 5, 15, 10, 2, ironH);
  p.R(cx - 4, 17, 8, 3, '#ffe89a');
  addGlow(wins, cx - 4, 17, 8, 3);
  p.R(cx - 3, 11, 6, 4, ironD);
  p.R(cx - 1, 2, 2, 10, ironH);
  p.R(cx - 1, 1, 2, 2, '#fff0a8');
  addGlow(wins, cx - 1, 1, 2, 2);
}

function drawWindmill(p, wins, W, H) {
  // Dutch Kinderdijk windmill (2×2 = 64×64)
  // Matches renderer.js rotating sails pivot at logical (b.w * 8 + 1, 11) -> (34, 22) in 2× pixels!
  const cx = Math.floor(W / 2);
  const hubX = W / 2 + 2; // 34 in 64×64 canvas
  const hubY = 22;
  const wall = '#c89a6a', wallH = '#e4bc8c', wallD = '#9c7046';

  // Gently tapering warm brick/plaster windmill tower
  for (let y = 26; y < H - 2; y++) {
    const t = (y - 26) / (H - 28);
    const half = Math.round(10 + t * 7);
    p.R(cx - half, y, half * 2, 1, wall);
    p.R(cx - half, y, Math.max(2, Math.floor(half * 0.35)), 1, wallH);
    p.R(cx + half - Math.max(2, Math.floor(half * 0.32)), y, Math.max(2, Math.floor(half * 0.32)), 1, wallD);
    if (y % 5 === 0) p.R(cx - half + 1, y, half * 2 - 2, 1, wallD);
  }
  // Stone foundation base
  p.R(cx - 17, H - 7, 34, 5, '#86827a');
  p.R(cx - 17, H - 7, 34, 1, '#aba69e');

  // Wrap-around wooden miller's gallery stage (stelling)
  p.R(cx - 18, 39, 36, 3, '#724626');
  p.R(cx - 18, 39, 36, 1, '#9e6c42');
  p.R(cx - 18, 35, 36, 1, '#58341c');
  for (let rx = cx - 17; rx <= cx + 17; rx += 5) p.R(rx, 35, 1, 4, '#58341c');

  // Steep thatched-timber windmill cap with Dutch green trim
  for (let y = 9; y < 27; y++) {
    const t = (y - 9) / 18;
    const half = Math.round(3 + t * 9);
    p.R(cx - half, y, half * 2, 1, '#8a4830');
    p.R(cx - half, y, Math.max(1, Math.floor(half * 0.4)), 1, '#b06648');
    p.R(cx + half - Math.max(1, Math.floor(half * 0.35)), y, Math.max(1, Math.floor(half * 0.35)), 1, '#5c2e1e');
  }
  p.R(cx - 12, 25, 24, 3, '#38684c'); // Dutch green fascia trim
  p.R(cx - 11, 25, 22, 1, '#568e6c');

  // Wooden axle hub housing centered right on renderer.js's rotating sail pivot!
  p.R(hubX - 3, hubY - 3, 6, 6, '#3e2618');
  p.R(hubX - 2, hubY - 2, 4, 4, '#6a442a');
  p.P(hubX - 1, hubY - 1, '#c89868');

  // Mullioned window + Dutch timber door
  hiWin(p, wins, cx - 4, 29, 7, 7, '#f4f0e6', '#4a6e94');
  hiDoor(p, cx - 5, H - 19, 10, 17, '#4c2e1c');
}

function drawTower(p, wins, W, H) {
  // Lucerne Water Tower (Wasserturm) & Wooden Chapel Bridge (2×3 = 64×96)
  const cx = Math.floor(W / 2);
  const stL = '#b6a894', stM = '#988a78', stR = '#746858', stD = '#5c5244';

  // Three-faceted octagonal stone tower shaft
  p.R(10, 26, 13, H - 28, stL);
  p.R(23, 26, 18, H - 28, stM);
  p.R(41, 26, 13, H - 28, stR);
  for (let y = 32; y < H - 4; y += 7) {
    p.R(10, y, 44, 1, stD);
    p.P(16, y - 3, stD);
    p.P(32, y - 3, stD);
    p.P(47, y - 3, stD);
  }
  // Vertical facet edges
  p.R(23, 26, 1, H - 28, '#c8bca8');
  p.R(41, 26, 1, H - 28, stD);

  // Steep octagonal terracotta tiled roof
  for (let ry = 4; ry < 27; ry++) {
    const t = (ry - 4) / 23;
    const half = Math.max(2, Math.round(2 + t * 25));
    p.R(cx - half, ry, half * 2, 1, ry % 4 === 0 ? '#68261a' : '#943c2c');
    p.R(cx - half, ry, Math.max(1, Math.floor(half * 0.42)), 1, ry % 4 === 0 ? '#843424' : '#b85642');
    p.R(cx + half - Math.max(1, Math.floor(half * 0.36)), ry, Math.max(1, Math.floor(half * 0.36)), 1, '#642418');
  }
  p.R(cx - 27, 26, 54, 2, '#4c1a12');
  p.R(cx - 1, 1, 2, 4, '#f4c840'); // golden spire finial

  // Recessed medieval glowing window & upper arrow slit
  hiArchWin(p, wins, cx - 4, 42, 8, 12, stD, '#ffd890');
  p.R(cx - 1, 31, 2, 5, '#342c24');

  // Iconic covered wooden Chapel Bridge (Kapellbrücke) crossing the lower base!
  p.R(1, 74, W - 2, 4, '#b88242');
  p.R(1, 73, W - 2, 2, '#d8a25e'); // sunlit bridge roof ridge
  p.R(1, 78, W - 2, 10, '#6e4622'); // timber walkway interior
  p.R(1, 78, W - 2, 2, '#4a2e16'); // deep eaves shadow
  p.R(1, 86, W - 2, 4, '#a67438'); // wooden railing
  p.R(1, 86, W - 2, 1, '#d29c58');
  for (let bx = 4; bx < W - 4; bx += 8) {
    p.R(bx, 78, 2, 9, '#986632');
    p.R(bx + 2, 80, 4, 5, '#3a2414'); // open bridge window bays
  }
  p.R(1, 90, W - 2, 4, '#5a4e42'); // river pier beams
}

function drawSacreCoeur(p, wins, W, H) {
  // Paris Montmartre Sacré-Cœur Basilica (7×4 = 224×128)
  const st = '#f6f2ea', stH = '#ffffff', stM = '#dcd5c8', stD = '#b8b0a0';
  const cx = Math.floor(W / 2);

  // Monumental white travertine basilica facade
  ashlarWall(p, 10, 62, W - 20, H - 64, st, stH, stM, 8, 16);
  p.R(10, 62, 4, H - 64, stH);
  p.R(W - 14, 62, 4, H - 64, stD);
  // Cornice & balustrade across roofline
  p.R(8, 60, W - 16, 4, stH);
  p.R(8, 64, W - 16, 2, stD);

  // Five-dome Romano-Byzantine Montmartre skyline:
  // Outer bell-turret cupolas
  for (const ox of [cx - 82, cx + 82]) {
    p.R(ox - 8, 50, 16, 12, st);
    p.R(ox + 5, 50, 3, 12, stD);
    ovoidDome(p, ox, 50, 8, 13, st, stH, stM, stD);
  }
  // Flanking secondary ovoid domes
  for (const fx of [cx - 48, cx + 48]) {
    p.R(fx - 13, 46, 26, 16, st);
    p.R(fx + 8, 46, 5, 16, stM);
    for (let ax = fx - 9; ax <= fx + 9; ax += 6) p.R(ax, 50, 3, 7, '#7c766a');
    ovoidDome(p, fx, 46, 13, 19, st, stH, stM, stD);
  }
  // Towering central colonnaded drum + grand ovoid dome
  p.R(cx - 24, 38, 48, 24, st);
  p.R(cx - 24, 38, 4, 24, stH);
  p.R(cx + 18, 38, 6, 24, stM);
  p.R(cx - 25, 37, 50, 2, stH);
  p.R(cx - 25, 59, 50, 2, stD);
  for (let ax = cx - 18; ax <= cx + 16; ax += 6) {
    p.R(ax, 42, 3, 13, '#6e6a62');
    p.P(ax + 1, 41, '#6e6a62');
  }
  ovoidDome(p, cx, 38, 24, 28, st, stH, stM, stD);

  // Central triangular classical pediment fronton
  for (let i = 0; i < 12; i++) {
    p.R(cx - 24 + i * 2, 62 - i, 48 - i * 4, 1, i < 2 ? stH : st);
  }
  p.R(cx - 24, 62, 48, 2, stD);
  // Arched stained-glass nave window
  hiArchWin(p, wins, cx - 6, 68, 12, 16, stD, '#5a7ec0');
  hiArchWin(p, wins, cx - 54, 72, 10, 14, stD, '#5a7ec0');
  hiArchWin(p, wins, cx + 44, 72, 10, 14, stD, '#5a7ec0');

  // Grand Romanesque triple-arched entrance portico + side arcades
  const archBaseY = H - 8;
  for (const ax of [cx - 22, cx, cx + 22]) {
    p.R(ax - 7, 94, 14, archBaseY - 94, '#5e5850');
    p.R(ax - 5, 90, 10, 5, '#5e5850');
    p.R(ax - 3, 88, 6, 3, '#5e5850');
    // Paired stone columns flanking each portal
    p.R(ax - 10, 92, 3, archBaseY - 92, stH);
    p.R(ax + 7, 92, 3, archBaseY - 92, stD);
  }
  for (const ax of [26, 44, W - 44, W - 26]) {
    p.R(ax - 5, 98, 10, archBaseY - 98, '#7a7266');
    p.R(ax - 3, 95, 6, 4, '#7a7266');
  }
  // Wide Montmartre white travertine terrace steps
  p.R(8, H - 8, W - 16, 2, stH);
  p.R(6, H - 6, W - 12, 2, stM);
  p.R(4, H - 4, W - 8, 2, stD);
}

function drawDuomo(p, wins, W, H) {
  // Milan Duomo di Milano (4×3 = 128×96) — white Candoglia marble Gothic spires
  const mb = '#f4efe8', mbH = '#ffffff', mbM = '#ddd4ca', mbD = '#b8aca0';
  const cx = Math.floor(W / 2);

  // Stepped triangular Gothic marble facade silhouette
  for (let x = 6; x < W - 6; x++) {
    const dist = Math.abs(x - cx) / (W * 0.45);
    const roofY = Math.round(24 + dist * 22);
    p.R(x, roofY, 1, H - roofY - 2, mb);
    p.P(x, roofY, mbH);
    p.P(x, roofY + 1, mbM);
  }
  // Subtle marble courses
  for (let y = 34; y < H - 6; y += 8) p.R(8, y, W - 16, 1, mbM);

  // Forest of iconic slender marble spires & pinnacles rising across the entire roofline!
  for (let sx = 8; sx <= W - 10; sx += 9) {
    const dist = Math.abs(sx - cx) / (W * 0.45);
    const baseY = Math.round(24 + dist * 22);
    const spireH = sx === cx || Math.abs(sx - cx) < 5 ? 18 : Math.round(14 - dist * 5);
    // Vertical marble Gothic pilaster running all the way down the facade
    p.R(sx, baseY, 2, H - baseY - 4, mbH);
    p.R(sx + 2, baseY, 1, H - baseY - 4, mbD);
    // Rising spire pinnacle
    p.R(sx, baseY - spireH, 3, spireH, mbM);
    p.R(sx, baseY - spireH, 1, spireH, mbH);
    p.R(sx + 1, baseY - spireH - 3, 1, 3, mbH);
  }

  // Tallest central spire + golden Madonnina statue at the very apex!
  p.R(cx - 2, 9, 4, 16, mbM);
  p.R(cx - 1, 9, 2, 16, mbH);
  p.R(cx - 1, 2, 2, 7, '#f4c840');
  p.P(cx, 1, '#fff6b8');

  // Gothic stained-glass lancet windows + central sunburst rose window
  for (const wx of [18, 36, W - 44, W - 26]) {
    hiArchWin(p, wins, wx, 48, 8, 16, mbD, '#5278c0');
  }
  disc(p, cx, 42, 7, 7, mbD);
  disc(p, cx, 42, 5, 5, '#4c74c2');
  disc(p, cx, 42, 2, 2, '#f6d468');
  addGlow(wins, cx - 5, 37, 10, 10);

  // Five carved dark bronze Gothic portals with triangular marble pediments
  const portals = [16, 36, cx - 7, W - 44, W - 24];
  for (let i = 0; i < portals.length; i++) {
    const px = portals[i];
    const pw = i === 2 ? 14 : 9;
    const ph = i === 2 ? 22 : 16;
    const py = H - ph - 3;
    p.R(px - 1, py - 2, pw + 2, ph + 2, mbD);
    p.R(px, py, pw, ph, '#544438');
    p.R(px + Math.floor(pw / 2), py, 1, ph, '#342820');
    // Pointed pediment crown
    for (let k = 0; k < 4; k++) p.R(px + k, py - 3 - k, Math.max(2, pw - k * 2), 1, mbH);
  }
  p.R(4, H - 4, W - 8, 2, mbD);
}

function drawPalais(p, wins, W, H) {
  // Cannes Palais des Festivals (3×2 = 96×64)
  const cx = Math.floor(W / 2);
  // Crisp gleaming modernist white marble facade
  p.R(4, 17, W - 8, H - 19, '#f2f4f8');
  p.R(4, 17, 3, H - 19, '#ffffff');
  p.R(W - 7, 17, 3, H - 19, '#d2d8e2');
  // Cantilevered brushed-silver roof deck
  p.R(2, 10, W - 4, 8, '#bfc6d2');
  p.R(3, 10, W - 6, 2, '#e8ecf2');
  p.R(2, 17, W - 4, 2, '#868e9e');

  // Row of international Cannes Film Festival rooftop flags
  const flagCols = ['#3a6ae8', '#e44238', '#f2c23e', '#3aa484', '#3a6ae8'];
  for (let i = 0; i < flagCols.length; i++) {
    const fx = 10 + i * 17;
    p.R(fx, 2, 1, 9, '#444858');
    p.R(fx + 1, 2, 7, 4, flagCols[i]);
    p.R(fx + 2, 3, 2, 2, hiTint(flagCols[i], 0.35));
  }

  // Tall sunlit Riviera glass facade panels
  for (const wx of [10, 24, W - 36, W - 22]) {
    hiWin(p, wins, wx, 23, 10, 14, '#ffffff', '#5894d4');
  }
  // Central festival glass foyer above the red carpet
  hiWin(p, wins, cx - 12, 22, 24, 15, '#e2e6ee', '#6ab0ec');

  // Iconic Red Carpet Grand Staircase (Montée des Marches)!
  p.R(cx - 18, 41, 36, H - 43, '#c82636');
  for (let sy = 42; sy < H - 3; sy += 4) {
    p.R(cx - 18, sy, 36, 1, '#e84654'); // step tread highlight
    p.R(cx - 18, sy + 2, 36, 1, '#921826'); // riser shadow
  }
  // Golden velvet-rope stanchion rails along both sides of the red carpet
  p.R(cx - 19, 41, 2, H - 43, '#f4c840');
  p.R(cx + 17, 41, 2, H - 43, '#f4c840');
  for (let sy = 42; sy < H - 4; sy += 6) {
    p.P(cx - 19, sy, '#fff6b8');
    p.P(cx + 18, sy, '#fff6b8');
  }
  addGlow(wins, cx - 12, 41, 24, 6);
}

function drawCasino(p, wins, W, H) {
  // Monte-Carlo Casino (3×2 = 96×64) — Belle Époque domes & gilded facade
  const st = '#f2e4c6', stH = '#fcf4e0', stD = '#cab690';
  const gold = '#d6ae56', goldH = '#f6dc84';
  const cop = '#568a84', copH = '#78aea6', copD = '#365e5a';
  const cx = Math.floor(W / 2);

  // Cream-gold limestone palace walls
  ashlarWall(p, 4, 22, W - 8, H - 24, st, stH, stD, 7, 14);
  // Gilded Belle Époque cornice & roofline balustrade
  p.R(2, 19, W - 4, 4, gold);
  p.R(3, 19, W - 6, 1, goldH);
  p.R(2, 23, W - 4, 1, stD);

  // Twin Baroque green-patina copper domes on left & right corner pavilions
  copperDome(p, 16, 19, 10, 11, cop, copH, copD, '#f4c840');
  copperDome(p, W - 16, 19, 10, 11, cop, copH, copD, '#f4c840');

  // Ornate central Baroque pediment + gilded sunburst crest
  p.R(cx - 16, 14, 32, 6, st);
  p.R(cx - 12, 11, 24, 4, stH);
  p.R(cx - 6, 9, 12, 3, gold);
  p.R(cx - 2, 12, 4, 4, goldH);
  p.P(cx, 10, '#ffffff');

  // Tall glowing Beaux-Arts arched windows
  for (const wx of [10, 24, W - 32, W - 18]) {
    hiArchWin(p, wins, wx, 28, 8, 13, gold, '#ffd890');
  }
  // Grand portico glass-and-iron canopy + crimson carpet entrance
  p.R(cx - 14, 38, 28, 4, copD);
  p.R(cx - 13, 38, 26, 2, '#96d0d8');
  p.R(cx - 9, 42, 18, H - 44, '#462c1c');
  p.R(cx - 6, 44, 12, H - 46, '#ffe29c');
  p.R(cx - 1, 44, 2, H - 46, '#462c1c');
  addGlow(wins, cx - 6, 44, 12, H - 46);
  p.R(cx - 6, H - 4, 12, 2, '#cc2c3a'); // red arrival carpet
}

function drawSagrada(p, wins, W, H) {
  // Barcelona Basílica de la Sagrada Família (3×4 = 96×128)
  const st = '#dab684', stH = '#f0d2a4', stD = '#b28a58', stDD = '#7e5a34';
  const cx = Math.floor(W / 2);

  // Lower sculpted Nativity facade mass
  p.R(8, 62, W - 16, H - 64, st);
  for (let y = 66; y < H - 4; y += 6) p.R(8, y, W - 16, 1, stD);
  p.R(8, 62, 3, H - 64, stH);
  p.R(W - 11, 62, 3, H - 64, stD);

  // Helper to draw a sculpted parabolic Gaudí bell tower with mosaic pinnacle
  const gaudiTower = (tx, topY, baseY, maxHalf, pinCol) => {
    const h = baseY - topY;
    for (let y = topY; y < baseY; y++) {
      const t = (y - topY) / Math.max(1, h);
      const half = Math.max(2, Math.round(2 + Math.pow(t, 0.72) * (maxHalf - 2)));
      p.R(tx - half, y, half * 2, 1, st);
      p.R(tx - half, y, Math.max(1, Math.floor(half * 0.42)), 1, stH);
      p.R(tx + half - Math.max(1, Math.floor(half * 0.35)), y, Math.max(1, Math.floor(half * 0.35)), 1, stD);
      // Horizontal dark acoustic louver slits down tower spine
      if (y > topY + 7 && y < baseY - 4 && (y - topY) % 5 < 2) {
        p.R(tx - 1, y, 2, 1, stDD);
      }
    }
    // Colorful Gaudí Venetian-glass mosaic pinnacle crown!
    p.R(tx - 2, topY - 4, 4, 5, pinCol);
    p.R(tx - 1, topY - 6, 2, 3, '#f4c840');
    p.P(tx, topY - 7, '#ffffff');
  };

  // Central rear lantern spire + 4 iconic Nativity bell towers
  gaudiTower(cx, 6, 70, 7, '#e4523c');
  gaudiTower(cx - 14, 12, 74, 7, '#f4c840');
  gaudiTower(cx + 14, 12, 74, 7, '#44b098');
  gaudiTower(19, 24, 78, 7, '#e4523c');
  gaudiTower(W - 19, 24, 78, 7, '#44b098');

  // Sculpted green Cypress Tree of Life pinnacle at center
  for (let i = 0; i < 12; i++) {
    const half = Math.max(1, Math.floor(i * 0.4));
    p.R(cx - half, 52 + i, half * 2, 1, i % 3 === 0 ? '#62b46a' : '#3a8648');
  }
  p.P(cx, 51, '#e44238'); // red cross atop cypress

  // Glowing stained-glass rose window in Nativity facade
  disc(p, cx, 78, 7, 7, stDD);
  disc(p, cx, 78, 5, 5, '#46c4a8');
  disc(p, cx, 78, 2, 2, '#ffe078');
  addGlow(wins, cx - 5, 73, 10, 10);

  // Three soaring carved Gothic-Gaudí portals along base
  for (const [px, pw, ph] of [[16, 14, 24], [cx - 10, 20, 32], [W - 30, 14, 24]]) {
    const py = H - ph - 3;
    // Pointed sculptural gable above each portal
    for (let k = 0; k < 10; k++) {
      const rw = Math.max(2, pw + 2 - k * 2);
      p.R(px + Math.floor((pw - rw) / 2), py - k, rw, 1, k % 2 === 0 ? stH : stD);
    }
    p.R(px, py, pw, ph, '#462c1c');
    p.R(px + 2, py - 2, pw - 4, 3, '#462c1c');
    p.R(px + Math.floor(pw / 2), py + 2, 1, ph - 2, '#68462e');
  }
  p.R(6, H - 4, W - 12, 2, stDD);
}

function drawAlcazaba(p, wins, W, H) {
  // Málaga Alcazaba Moorish citadel (3×2 = 96×64)
  const st = '#cc9c64', stH = '#e4b882', stD = '#a27442', stDD = '#78522c';
  const cx = Math.floor(W / 2);

  // Fortified sandstone citadel walls
  ashlarWall(p, 2, 16, W - 4, H - 18, st, stH, stD, 7, 14);
  // Rhythmic stepped Moorish merlon battlements
  for (let x = 2; x < W - 4; x += 10) {
    p.R(x, 10, 6, 6, st);
    p.R(x + 1, 8, 4, 2, stH);
    p.R(x + 5, 10, 1, 6, stD);
  }
  // Elevated watchtower (Torre del Homenaje) on upper-left
  ashlarWall(p, 6, 4, 22, 18, '#be8c54', stH, stD, 6, 10);
  for (let x = 6; x <= 22; x += 6) {
    p.R(x, 1, 4, 3, '#be8c54');
    p.R(x, 1, 4, 1, stH);
  }
  p.R(15, 9, 3, 6, '#3c2414'); // arrow slit

  // Recessed Nasrid horseshoe gateway arch with alternating red/cream voussoirs
  p.R(cx - 12, H - 29, 24, 27, stDD);
  p.R(cx - 10, H - 25, 20, 23, '#462a18');
  p.R(cx - 8, H - 28, 16, 4, '#462a18');
  for (let i = 0; i < 6; i++) {
    p.R(cx - 10 + i * 3, H - 30, 3, 2, i % 2 === 0 ? '#b84434' : '#f0dec0');
  }
  p.R(cx - 1, H - 24, 2, 22, '#2a160c');

  // Warm lit Moorish windows flanking gate
  hiArchWin(p, wins, 14, 24, 7, 10, stDD, '#ffd890');
  hiArchWin(p, wins, W - 21, 24, 7, 10, stDD, '#ffd890');
  p.R(2, H - 4, W - 4, 2, stDD);
}

function drawCave(p, wins, W, H) {
  // Tangier Caves of Hercules (2×2 = 64×64) — Africa-shaped sea-cave opening
  const rk = '#9e8e6e', rkH = '#beb092', rkD = '#786a4e', rkDD = '#584c36';
  // Craggy coastal cliff face
  p.R(2, 8, W - 4, H - 10, rk);
  p.R(6, 4, W - 12, 6, rk);
  p.R(12, 2, W - 24, 4, rkH);
  // Stratified sedimentary limestone cliff bands & sunlit upper ridge
  p.R(8, 5, 18, 4, rkH);
  p.R(32, 6, 16, 3, rkH);
  for (let y = 14; y < H - 6; y += 7) {
    p.R(3, y, W - 6, 1, rkD);
    p.R(6 + (y % 9), y + 2, 12, 1, rkH);
  }
  // Coastal scrub/moss tufts clinging to upper cliff
  p.R(10, 4, 8, 2, '#5e884c');
  p.R(40, 5, 9, 2, '#4c743e');
  p.R(2, H - 7, W - 4, 5, rkDD);

  // Unmistakable Africa-shaped sea-cave opening!
  const cav = '#141620';
  p.R(16, 18, 28, 12, cav); // West + North Africa
  p.R(19, 16, 20, 4, cav);
  p.R(22, 30, 22, 8, cav);  // Central + Horn of Africa
  p.R(27, 38, 14, 10, cav); // Southern Africa taper
  p.R(31, 48, 8, 6, cav);
  p.R(33, 54, 4, 4, cav);   // Cape of Good Hope tip
  // Shaded cave rim bevel
  p.R(16, 17, 26, 1, rkDD);
  p.R(15, 18, 1, 12, rkDD);
  // Sparkling Atlantic ocean glimpse seen through the cave mouth!
  p.R(28, 24, 14, 7, '#3490e0');
  p.R(30, 25, 10, 3, '#64bdf8');
  p.R(32, 27, 6, 1, '#d2f2ff'); // sunlit wave crest
  addGlow(wins, 28, 24, 14, 7);
}

function drawCampus(p, wins, W, H) {
  // Approved Style A uOttawa Graph Lab from pixelart.js (3×3 = 96×96)
  const lime = '#ded0b4', limeD = '#c2b290', limeH = '#efe6d2';
  const garnet = '#8f1d2c', garnetH = '#b83c4c', garnetD = '#60121e';
  p.R(4, 32, W - 8, H - 34, lime);
  for (let y = 38; y < H - 6; y += 8) {
    p.R(4, y, W - 8, 1, limeD);
    for (let x = 8 + ((y / 8) & 1) * 8; x < W - 8; x += 16) p.R(x, y - 7, 1, 7, limeD);
  }
  p.R(4, 32, W - 8, 3, limeH);
  p.R(4, H - 6, W - 8, 4, '#9a9080');
  shingleRoof(p, 1, 22, W - 2, 11, garnet, garnetH, garnetD);

  // Central tower with glowing pixel graph-theory chalkboard
  const tx = Math.floor(W / 2 - 18);
  p.R(tx, 4, 36, 28, lime);
  p.R(tx, 4, 2, 28, limeH);
  p.R(tx + 34, 4, 2, 28, limeD);
  p.R(tx - 2, 1, 40, 6, garnet);
  p.R(tx - 1, 1, 38, 2, garnetH);
  p.R(tx - 2, 6, 40, 1, garnetD);
  p.R(tx + 4, 9, 28, 19, '#7a5830');
  p.R(tx + 5, 10, 26, 17, '#1c382a');
  addGlow(wins, tx + 5, 10, 26, 17);
  const nodes = [[tx + 9, 14], [tx + 18, 12], [tx + 26, 16], [tx + 12, 22], [tx + 23, 22]];
  const edges = [[0, 1], [1, 2], [0, 3], [1, 3], [1, 4], [2, 4], [3, 4]];
  for (const [a, b2] of edges) pxLine(p, nodes[a][0], nodes[a][1], nodes[b2][0], nodes[b2][1], '#8ec298');
  for (const [nx, ny] of nodes) {
    p.R(nx - 1, ny - 1, 3, 3, '#f6d254');
    p.P(nx, ny, '#fff6c8');
  }
  p.R(tx + 4, 27, 28, 2, '#c8b890');
  p.R(tx + 24, 26, 4, 1, '#ffffff');

  // Garnet banners
  for (const bx of [8, W - 14]) {
    p.R(bx, 36, 6, 18, garnet);
    p.R(bx, 42, 6, 2, '#d8d8de');
    p.R(bx + 1, 54, 4, 2, garnet);
    p.R(bx + 2, 56, 2, 2, garnetD);
  }
  // Tall university windows
  for (const wx of [18, 30, W - 38, W - 26]) hiWin(p, wins, wx, 40, 8, 11, '#b6a686', '#4c668a');
  for (const wx of [10, 22, W - 30, W - 18]) hiWin(p, wins, wx, 62, 8, 13, '#b6a686', '#4c668a');
  // Arched wooden entrance
  const dx = Math.floor(W / 2 - 8);
  p.R(dx - 2, H - 30, 20, 28, limeD);
  hiDoor(p, dx, H - 26, 16, 24, '#5a2a28');
  p.R(dx + 2, H - 28, 12, 3, '#5a2a28');
}

function drawClinic(p, wins, W, H) {
  // Approved Style A Ottawa Ortho Clinic from pixelart.js (3×3 = 96×96)
  const roof = '#d64438', rHi = '#f06c5c', rLo = '#962820';
  const wall = '#fbf6ea', wallSh = '#e0d6c0', cross = '#df3636';
  const cx = Math.floor(W / 2);
  p.R(4, 36, W - 8, H - 38, wall);
  p.R(4, H - 14, W - 8, 2, wallSh);
  p.R(4, H - 5, W - 8, 3, '#b8b0a0');
  shingleRoof(p, 10, 6, W - 20, 14, roof, rHi, rLo);
  shingleRoof(p, 1, 18, W - 2, 18, roof, rHi, rLo);
  // Rooftop cross badge
  p.R(cx - 7, 5, 14, 13, '#ffffff');
  p.R(cx - 2, 7, 4, 9, cross);
  p.R(cx - 5, 10, 10, 3, cross);
  // Facade red-cross plaque
  p.R(cx - 12, 40, 24, 19, '#ffffff');
  p.R(cx - 12, 58, 24, 2, wallSh);
  p.R(cx - 4, 42, 8, 15, cross);
  p.R(cx - 10, 46, 20, 7, cross);
  p.R(cx - 2, 43, 4, 2, '#ff8a80');
  // Warm reception windows
  hiWin(p, wins, 11, 44, 16, 12, '#dcd0b8', '#ffe098');
  hiWin(p, wins, W - 27, 44, 16, 12, '#dcd0b8', '#ffe098');
  hiWin(p, wins, 11, 66, 12, 10, '#dcd0b8', '#ffe098');
  hiWin(p, wins, W - 23, 66, 12, 10, '#dcd0b8', '#ffe098');
  // Entry canopy + glowing sliding doors
  p.R(cx - 16, 62, 32, 4, roof);
  p.R(cx - 16, 62, 32, 1, rHi);
  p.R(cx - 12, 66, 24, H - 68, '#586880');
  p.R(cx - 10, 68, 20, H - 72, '#ffebb2');
  p.R(cx - 1, 68, 2, H - 72, '#586880');
  addGlow(wins, cx - 10, 68, 20, H - 72);
}

function drawStairs(p, W, H) {
  // Hopewell Rocks red sandstone cliff & zig-zag wooden staircase (2×2 = 64×64)
  const rock = '#c45c3a', rockL = '#de7c56', rockD = '#9e4228', rockDD = '#7a2a18';
  const wood = '#b87c3c', woodL = '#d8a260', woodD = '#8a5826', woodDD = '#643c1a';
  const cx = Math.floor(W / 2);

  // Sliver of ocean floor seabed at very top
  p.R(1, 1, W - 2, 6, '#946048');
  p.R(5, 3, 12, 2, '#74463a');
  p.R(W - 20, 3, 14, 2, '#74463a');

  // Red sandstone Bay of Fundy cliff with stratified sedimentary layers
  p.R(1, 7, W - 2, H - 8, rock);
  for (let y = 14; y < H - 4; y += 9) {
    p.R(1, y, W - 2, 2, rockD);
    p.R(3 + (y % 7) * 2, y + 3, 12, 2, rockL);
    p.R(W - 18 + (y % 5), y + 4, 10, 2, rockL);
  }
  // Lush grassy cliff lip overhanging the top
  p.R(1, 6, W - 2, 4, '#6aa848');
  p.R(1, 10, W - 2, 2, '#4c8836');
  for (let gx = 4; gx < W - 4; gx += 7) p.R(gx, 12, 2, 2, '#4c8836');
  p.R(1, H - 4, W - 2, 3, rockDD);

  const tread = (x, y, w) => {
    p.R(x, y, w, 4, wood);
    p.R(x, y, w, 2, woodL);
    p.R(x, y + 4, w, 2, woodDD);
  };
  // Upper zig-zag wooden flight (descending toward sea floor at top-left)
  for (let i = 0; i < 4; i++) tread(10 + i * 6, 8 + i * 6, 14);
  // Mid-cliff wooden landing
  p.R(28, 30, 28, 6, wood);
  p.R(28, 30, 28, 2, woodL);
  p.R(28, 36, 28, 2, woodDD);
  // Lower flight descending to bottom-center entrance landing
  for (let i = 0; i < 3; i++) tread(36 - i * 4, 38 + i * 6, 16);

  // Entrance landing & timber stair gate at bottom-center
  p.R(cx - 12, H - 12, 24, 10, wood);
  p.R(cx - 12, H - 12, 24, 2, woodL);
  for (let x = cx - 10; x < cx + 11; x += 6) p.R(x, H - 10, 2, 8, woodD);
  p.R(cx - 6, H - 10, 12, 8, '#462a18');
  p.R(cx - 4, H - 8, 8, 2, woodD);

  // Wooden railing posts + crisp pixel handrails
  const posts = [
    [8, 6], [20, 16], [32, 22], [54, 24],
    [50, 34], [46, 42], [cx - 14, H - 18], [cx + 12, H - 18],
  ];
  for (const [px, py] of posts) {
    p.R(px, py, 2, 8, woodD);
    p.R(px, py, 2, 2, woodL);
  }
  pxLine(p, 8, 7, 32, 23, woodL);
  pxLine(p, 54, 25, 46, 43, woodL);
  p.R(cx - 14, H - 18, 28, 2, woodL);
  p.R(cx - 14, H - 16, 28, 1, woodDD);
}

function drawArena(p, wins, W, H) {
  // New York Madison Square Garden (6×4 = 192×128)
  const drum = '#2c2e40', drumH = '#40445e', drumD = '#1c1e2c';
  const roof = '#3e425c', roofH = '#585e7e';
  const cx = Math.floor(W / 2);

  // Curved cylindrical arena drum
  p.R(4, 22, W - 8, H - 24, drum);
  p.R(4, 22, 6, H - 24, drumH);
  p.R(W - 10, 22, 6, H - 24, drumD);

  // Stepped circular cable-suspended dome crown with vertical structural ribs
  p.R(2, 16, W - 4, 8, roof);
  p.R(10, 10, W - 20, 7, roof);
  p.R(26, 5, W - 52, 6, roofH);
  p.R(48, 3, W - 96, 3, '#6e7698');
  for (let rx = 14; rx < W - 12; rx += 12) {
    p.R(rx, 10, 2, 14, '#565c78');
    p.R(rx + 2, 16, 1, 8, drumD);
  }

  // Iconic ring of warm glowing stadium floodlights around upper drum frieze!
  p.R(4, 22, W - 8, 5, drumD);
  for (let lx = 8; lx < W - 8; lx += 8) {
    p.R(lx, 23, 4, 3, '#ffe896');
    p.R(lx + 1, 23, 2, 2, '#ffffff');
  }
  addGlow(wins, 8, 23, W - 16, 3);

  // Ribbed concrete pilasters + multi-tier concourse arena windows
  for (let rx = 8; rx < W - 6; rx += 14) {
    p.R(rx, 28, 3, H - 30, drumH);
    p.R(rx + 3, 28, 1, H - 30, drumD);
  }
  for (let ry = 32; ry < H - 46; ry += 16) {
    for (let wx = 14; wx < W - 18; wx += 14) {
      hiWin(p, wins, wx, ry, 7, 9, '#1a1c2a', '#5276ce');
    }
  }

  // Blazing crimson-and-gold neon Madison Square Garden marquee!
  const mx = 22, mw = W - 44, my = H - 42, mh = 18;
  p.R(mx, my, mw, mh, '#0e1018');
  p.R(mx + 2, my + 2, mw - 4, mh - 4, '#cc2238');
  p.R(mx + 4, my + 4, mw - 8, 2, '#f2485c');
  // Chasing golden marquee bulbs along top & bottom border
  for (let bx = mx + 4; bx < mx + mw - 4; bx += 6) {
    p.R(bx, my + 1, 2, 2, '#ffe47a');
    p.R(bx, my + mh - 3, 2, 2, '#ffe47a');
  }
  // Crisp pixel neon lettering bars inside marquee
  for (let lx = mx + 12; lx < mx + mw - 14; lx += 10) {
    p.R(lx, my + 7, 7, 4, '#fff6cc');
    p.R(lx + 2, my + 8, 3, 2, '#cc2238');
  }
  addGlow(wins, mx + 2, my + 2, mw - 4, mh - 4);

  // Wide dark-glass arena entrance doors + steel overhang & plaza steps
  p.R(cx - 30, H - 24, 60, 3, '#687088');
  p.R(cx - 26, H - 21, 52, 19, '#121622');
  for (let dx = cx - 22; dx <= cx + 16; dx += 12) {
    p.R(dx, H - 19, 9, 16, '#2a3c58');
    p.P(dx + 1, H - 17, '#8ec8f8');
  }
  p.R(cx - 32, H - 4, 64, 2, '#787e90');
}

function drawHassan(p, wins, W, H) {
  // Rabat Hassan Tower — unfinished Almohad sandstone minaret (2×4 = 64×128)
  const st = '#cc925c', stH = '#e4b07c', stD = '#a26c3c', stDD = '#7a4e2a';
  const teal = '#349488';
  const cx = Math.floor(W / 2);

  // Monumental square rose-ochre sandstone minaret shaft
  ashlarWall(p, 10, 12, W - 20, H - 14, st, stH, stD, 8, 12);
  p.R(10, 12, 3, H - 14, stH);
  p.R(W - 13, 12, 3, H - 14, stD);

  // Flat unfinished stepped sandstone summit + weathered merlons
  p.R(8, 7, W - 16, 6, '#dca66e');
  p.R(8, 7, W - 16, 2, stH);
  p.R(8, 12, W - 16, 1, stDD);
  for (let x = 9; x < W - 10; x += 8) {
    p.R(x, 2, 5, 5, '#dca66e');
    p.R(x + 1, 1, 3, 2, stH);
  }

  // Tier 1 (upper): Carved Almohad sebka diamond latticework + zellige band + twin arches
  p.R(14, 18, W - 28, 28, stD);
  p.R(15, 19, W - 30, 26, st);
  for (let sy = 20; sy < 42; sy += 6) {
    for (let sx = 17; sx < W - 19; sx += 6) {
      pxLine(p, sx, sy + 2, sx + 2, sy, stD);
      pxLine(p, sx + 2, sy, sx + 4, sy + 2, stH);
      pxLine(p, sx, sy + 2, sx + 2, sy + 4, stH);
      pxLine(p, sx + 2, sy + 4, sx + 4, sy + 2, stD);
    }
  }
  // Turquoise zellige tile frieze band
  p.R(14, 16, W - 28, 3, teal);
  dither(p, 14, 16, W - 28, 3, '#f2e6c8', 2);
  hiArchWin(p, wins, cx - 10, 28, 7, 11, stDD, '#ffd890');
  hiArchWin(p, wins, cx + 3, 28, 7, 11, stDD, '#ffd890');

  // Tier 2 (middle): Triple scalloped multifoil Almohad blind arcade
  p.R(14, 52, W - 28, 28, stD);
  for (const ax of [18, cx - 4, W - 26]) {
    p.R(ax, 58, 8, 20, stDD);
    p.R(ax + 1, 55, 6, 4, stDD);
    p.R(ax + 2, 59, 4, 18, '#5c381e');
  }
  hiArchWin(p, wins, cx - 3, 59, 6, 10, stH, '#ffd890');

  // Tier 3 (lower): Carved blind panel + recessed horseshoe portal arch
  p.R(16, 88, W - 32, 16, stD);
  p.R(18, 90, W - 36, 12, st);
  p.R(cx - 7, H - 22, 14, 20, '#462a18');
  p.R(cx - 5, H - 25, 10, 4, '#462a18');
  p.R(cx - 8, H - 26, 16, 2, stH);

  // Iconic ruined marble column stumps standing at the foot of the Hassan esplanade!
  for (const [rx, rh] of [[2, 20], [6, 14], [W - 10, 16], [W - 6, 22]]) {
    const ry = H - rh - 2;
    p.R(rx, ry, 4, rh, '#d8ceba');
    p.R(rx, ry, 2, rh, '#f0e8d8');
    p.R(rx + 3, ry, 1, rh, '#a89e8c');
    p.R(rx, ry, 4, 2, '#f6f0e4');
  }
  p.R(2, H - 4, W - 4, 2, stDD);
}

// ═══════════════════════════════════════════════
// MAIN EXPORT — ALL 14 GENERIC + ALL 21 LANDMARKS
// ═══════════════════════════════════════════════

export function makeBuildingHi(b) {
  const W = b.w * HI_TILE;
  const H = b.h * HI_TILE;
  const [c, ctx] = makeCanvas(W, H);
  const p = painter(ctx);
  const wins = [];
  const v = b.variant || 0;
  const style = b.style;

  switch (style) {
    // 14 generic styles
    case 'na': drawNA(p, wins, W, H, v, false); break;
    case 'surfshack': drawNA(p, wins, W, H, v, true); break;
    case 'brick': drawBrick(p, wins, W, H, v); break;
    case 'stone': drawStone(p, wins, W, H); break;
    case 'haussmann': drawHaussmann(p, wins, W, H); break;
    case 'glass': drawGlass(p, wins, W, H, v); break;
    case 'dutch': drawDutch(p, wins, W, H, v); break;
    case 'riviera':
    case 'med':
    case 'italian': drawMediterranean(p, wins, W, H, v, style); break;
    case 'moroccan': drawMoroccan(p, wins, W, H, v); break;
    case 'medina': drawMedina(p, wins, W, H); break;
    case 'chalet': drawChalet(p, wins, W, H); break;
    case 'terminal': drawTerminal(p, wins, W, H); break;

    // 21 iconic world landmarks
    case 'parliament': drawParliament(p, wins, W, H); break;
    case 'legislature': drawLegislature(p, wins, W, H); break;
    case 'cntower': drawCnTower(p, wins, W, H); break;
    case 'basilica': drawBasilica(p, wins, W, H); break;
    case 'chateau': drawChateau(p, wins, W, H); break;
    case 'lighthouse': drawLighthouse(p, wins, W, H); break;
    case 'eiffel': drawEiffel(p, wins, W, H); break;
    case 'windmill': drawWindmill(p, wins, W, H); break;
    case 'tower': drawTower(p, wins, W, H); break;
    case 'sacrecoeur': drawSacreCoeur(p, wins, W, H); break;
    case 'duomo': drawDuomo(p, wins, W, H); break;
    case 'palais': drawPalais(p, wins, W, H); break;
    case 'casino': drawCasino(p, wins, W, H); break;
    case 'sagrada': drawSagrada(p, wins, W, H); break;
    case 'alcazaba': drawAlcazaba(p, wins, W, H); break;
    case 'cave': drawCave(p, wins, W, H); break;
    case 'campus': drawCampus(p, wins, W, H); break;
    case 'clinic': drawClinic(p, wins, W, H); break;
    case 'stairs': drawStairs(p, W, H); break;
    case 'arena': drawArena(p, wins, W, H); break;
    case 'hassan': drawHassan(p, wins, W, H); break;

    default: {
      p.R(3, 10, W - 6, H - 12, '#dcd4c4');
      shingleRoof(p, 1, 2, W - 2, 10, '#8a5a3a', '#aa7854', '#5e3c24');
      hiDoor(p, Math.floor(W / 2 - 5), H - 20, 10, 18);
      break;
    }
  }

  outline(c, OUT_DARK);
  return { canvas: c, windows: wins, hi: true };
}
