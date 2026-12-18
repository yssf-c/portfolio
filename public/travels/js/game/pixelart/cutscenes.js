// ═══════════════════════════════════════════════
// PIXELART CUTSCENES — Pure 240×150 Style A DS Pokémon
// Animated Pixel Sequences & Transitions.
//
// Strict pixel-art rules:
//  - Integer pixel grid ONLY (fillRect / 1px plots / Bresenham / pixel discs).
//  - ZERO ctx.arc / bezierCurveTo / linear or radial gradients / blur.
//  - Crisp stepped GBA frame cadence (~18 FPS).
// ═══════════════════════════════════════════════

import { painter, disc, dither, pxLine, ring } from './primitives.js';

export const CUT_W = 240;
export const CUT_H = 150;

// Tiny crisp 3×5 pixel bitmap font for in-scene Jumbotron / VS ribbons
const PIX_FONT = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101010010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111',
  4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001010010',
  8: '111101111101111', 9: '111101111001111',
  ':': '000010000010000', '-': '000000111000000', '.': '000000000000010', '!': '010010010000010',
  "'": '010010000000000', ' ': '000000000000000',
};

function drawPixText(p, str, x, y, col, scale = 1, shadow = null) {
  let cx = x | 0;
  for (const raw of String(str).toUpperCase()) {
    const g = PIX_FONT[raw] || PIX_FONT[' '];
    for (let i = 0; i < 15; i++) {
      if (g[i] !== '1') continue;
      const dx = (i % 3) * scale, dy = Math.floor(i / 3) * scale;
      if (shadow) p.R(cx + dx + scale, y + dy + scale, scale, scale, shadow);
      p.R(cx + dx, y + dy, scale, scale, col);
    }
    cx += (raw === ':' || raw === "'" || raw === '.' ? 2 : 4) * scale;
  }
}

// Helper: tiny crisp pixel basketball player (10×16)
function drawCourtPlayer(p, x, y, jersey, trim, skin, stride = 0, armsUp = false) {
  const px = Math.round(x), py = Math.round(y);
  // Shadow on hardwood
  p.R(px - 4, py + 1, 8, 2, 'rgba(30,20,10,0.34)');
  // Sneakers + legs
  const lOff = stride > 0 ? 1 : stride < 0 ? -1 : 0;
  p.R(px - 3 + lOff, py - 3, 2, 4, skin); p.R(px - 4 + lOff, py, 3, 2, '#f4f0e8');
  p.R(px + 1 - lOff, py - 3, 2, 4, skin); p.R(px + 1 - lOff, py, 3, 2, '#f4f0e8');
  // Shorts
  p.R(px - 4, py - 6, 8, 3, jersey); p.R(px - 4, py - 4, 8, 1, trim);
  // Jersey torso
  p.R(px - 4, py - 11, 8, 5, jersey);
  p.R(px - 2, py - 10, 4, 2, trim); // jersey number stripe
  // Arms
  if (armsUp) {
    p.R(px - 6, py - 15, 2, 5, skin); p.R(px + 4, py - 15, 2, 5, skin);
  } else {
    p.R(px - 6, py - 10, 2, 4, skin); p.R(px + 4, py - 10, 2, 4, skin);
  }
  // Head + hair
  p.R(px - 3, py - 16, 6, 5, skin);
  p.R(px - 3, py - 17, 6, 2, '#1e1818');
  p.P(px - 1, py - 14, '#141620'); p.P(px + 1, py - 14, '#141620');
}

// Helper: pixel basketball (5×5)
function drawBall(p, cx, cy) {
  const x = Math.round(cx), y = Math.round(cy);
  p.R(x - 2, y - 1, 5, 3, '#e86a24');
  p.R(x - 1, y - 2, 3, 5, '#e86a24');
  p.R(x - 1, y - 1, 2, 1, '#ff9c4c');
  p.R(x - 2, y, 5, 1, '#3a1e12');
  p.R(x, y - 2, 1, 5, '#3a1e12');
}

// ═══════════════════════════════════════════════
// 1. NEW YORK ARENA — TIP-OFF & LOCKDOWN SEQUENCE (5.2s)
//    Act 1 (0..2.8s): Live 5-on-5 tip-off, fast break, jump shot & swish!
//    Act 2 (2.8..5.2s): Floodlight blackout, Jumbotron static -> GROUND STOP,
//                       Standby portrait & steel shutters slamming down!
// ═══════════════════════════════════════════════
export function drawArenaTipoffFrame(ctx, t, dur = 5.2) {
  const p = painter(ctx);
  const W = CUT_W, H = CUT_H;
  const f = Math.floor(t * 16);

  // Determine lockdown lighting phase
  const blackout = t >= 2.85;
  const flicker = t >= 2.75 && t < 3.15 && (f % 2 === 0);
  const lightsOn = !blackout || flicker ? (t < 2.85 ? 4 : t < 3.05 ? 2 : 0) : 0;
  const dim = lightsOn === 0 ? 1 : lightsOn === 2 ? 0.5 : 0;

  // 1. Rafters & upper arena ceiling
  p.R(0, 0, W, 38, dim > 0.7 ? '#090b14' : '#141828');
  // Steel truss beams
  for (let x = 0; x < W; x += 24) {
    pxLine(p, x, 0, x + 12, 14, dim > 0.7 ? '#121626' : '#242a40');
    pxLine(p, x + 24, 0, x + 12, 14, dim > 0.7 ? '#121626' : '#242a40');
  }
  p.R(0, 14, W, 2, dim > 0.7 ? '#141826' : '#2e344c');

  // 4 Overhead floodlight banks (cut out during lockdown!)
  const banks = [28, 76, 164, 212];
  for (let i = 0; i < banks.length; i++) {
    const bx = banks[i];
    const on = !blackout || (t < 2.95 && i > 0) || (t < 3.10 && i > 2);
    p.R(bx - 9, 10, 18, 5, '#2a2e40');
    p.R(bx - 7, 12, 14, 3, on ? '#fff6c8' : '#181a24');
    if (on) {
      // Crisp pixel-dithered light cone
      dither(p, bx - 12, 16, 24, 18, 'rgba(255,244,196,0.12)', 1);
    }
  }

  // 2. Packed Arena Stands (upper + lower tiers with animated cheering crowd!)
  const standBg = dim > 0.7 ? '#121420' : '#242838';
  p.R(0, 36, W, 44, standBg);
  const shirts = ['#d63844', '#f4f0e8', '#2a5ad0', '#f2c23e', '#d63844', '#4a5268'];
  const skins = ['#e0a878', '#a87048', '#f2caa4', '#7a5234', '#c88c5e'];
  const excited = !blackout && (t > 2.15 || (t > 0.4 && t < 0.9));
  for (let row = 0; row < 4; row++) {
    const ry = 40 + row * 10;
    p.R(0, ry + 6, W, 2, dim > 0.7 ? '#0c0e18' : '#363c52');
    for (let x = 6 + (row & 1) * 5; x < W - 6; x += 11) {
      const id = (row * 31 + x * 7) % 97;
      if (id % 11 === 0) continue; // occasional empty seat
      const bob = excited ? ((f + id) % 2) : (blackout ? 0 : (((f >> 2) + id) % 3 === 0 ? 1 : 0));
      const sh = dim > 0.7 ? '#242838' : shirts[id % shirts.length];
      const sk = dim > 0.7 ? '#4a3c34' : skins[id % skins.length];
      p.R(x, ry + 1 - bob, 6, 5, sh);
      p.R(x + 1, ry - 3 - bob, 4, 4, sk);
      p.R(x + 1, ry - 4 - bob, 4, 1, '#14141c');
      if (excited && (id % 3 === 0)) {
        p.R(x - 1, ry - 4 - bob, 1, 5, sk);
        p.R(x + 6, ry - 4 - bob, 1, 5, sk);
      }
      // Camera flashbulbs popping in crowd during Act 1!
      if (!blackout && ((f * 13 + id * 17) % 73 === 0)) {
        p.R(x + 1, ry - 3, 4, 4, '#ffffff');
        p.R(x + 2, ry - 5, 2, 8, '#fff8c8');
        p.R(x - 1, ry - 2, 8, 2, '#fff8c8');
      }
    }
  }

  // Courtside LED ribbon banner
  p.R(0, 78, W, 6, '#0e101c');
  if (blackout && t > 3.35) {
    const blink = (f % 4) < 2;
    p.R(0, 79, W, 4, blink ? '#a81828' : '#4a0c16');
    for (let x = 8; x < W - 16; x += 56) drawPixText(p, 'LOCKDOWN', x, 79, '#ffd0a0', 1);
  } else if (!blackout) {
    p.R(0, 79, W, 4, '#182858');
    const scroll = (f * 3) % 80;
    for (let x = -scroll; x < W; x += 80) drawPixText(p, 'GAME NIGHT  NY', x, 79, '#f2c23e', 1);
  }

  // 3. Polished Maple Hardwood Court (y = 84..150)
  const woodA = dim > 0.7 ? '#5a442c' : '#d8a45c';
  const woodB = dim > 0.7 ? '#4c3824' : '#c8924c';
  const lineCol = dim > 0.7 ? '#7a7874' : '#f8f4e8';
  const paintCol = dim > 0.7 ? '#1c2648' : '#2a4ca0';
  p.R(0, 84, W, H - 84, woodA);
  for (let y = 84; y < H; y += 6) p.R(0, y, W, 2, woodB);
  // Court boundaries & center circle
  p.R(8, 88, W - 16, 2, lineCol);
  p.R(8, H - 6, W - 16, 2, lineCol);
  p.R(119, 88, 2, H - 94, lineCol); // midcourt
  ring(p, 120, 117, 14, lineCol);
  // Painted keys (left & right)
  p.R(8, 102, 34, 30, paintCol); p.R(8, 102, 34, 2, lineCol); p.R(8, 130, 34, 2, lineCol); p.R(40, 102, 2, 30, lineCol);
  p.R(W - 42, 102, 34, 30, paintCol); p.R(W - 42, 102, 34, 2, lineCol); p.R(W - 42, 130, 34, 2, lineCol); p.R(W - 42, 102, 2, 30, lineCol);

  // Left & Right Basketball Hoops (stanchion, glass board, orange rim, animated swish net!)
  const swish = t >= 2.22 && t < 2.65 ? ((f % 2) ? 2 : -1) : 0;
  // Left hoop
  p.R(4, 96, 4, 22, '#242838'); p.R(8, 86, 3, 14, '#d8eefc'); p.R(11, 95, 7, 2, '#e86420');
  p.R(12, 97, 5, 5, '#f0ece4');
  // Right hoop (where the Act 1 play scores!)
  p.R(W - 8, 96, 4, 22, '#242838');
  p.R(W - 11, 86, 3, 14, '#d8eefc');
  p.R(W - 18, 95, 7, 2, '#e86420');
  p.R(W - 17 + swish, 97, 5, 5, '#f4f0e8');
  if (swish !== 0) {
    // Crisp swish sparkle pixels!
    p.P(W - 19, 98, '#fff6c8'); p.P(W - 11, 100, '#fff6c8');
  }

  // 4. Animated 5-on-5 Pixel Basketball Players + Ball Choreography!
  const RED = '#d6323e', RED_T = '#ffffff';
  const BLU = '#2858c8', BLU_T = '#f2c23e';
  if (t < 0.75) {
    // Tip-off jump ball at center court!
    const jump = Math.round(Math.sin(Math.min(1, t / 0.55) * Math.PI) * 14);
    drawCourtPlayer(p, 112, 118 - jump, RED, RED_T, '#d89c6c', 0, true);
    drawCourtPlayer(p, 128, 118 - jump, BLU, BLU_T, '#a46c44', 0, true);
    drawCourtPlayer(p, 84, 110, RED, RED_T, '#e8b890', 1);
    drawCourtPlayer(p, 96, 132, RED, RED_T, '#c88c5c', -1);
    drawCourtPlayer(p, 152, 112, BLU, BLU_T, '#f0c8a0', -1);
    drawCourtPlayer(p, 144, 134, BLU, BLU_T, '#b87c52', 1);
    const ballY = 104 - Math.round(Math.sin(Math.min(1, t / 0.65) * Math.PI) * 28);
    const ballX = t < 0.45 ? 120 : 120 + (t - 0.45) * 90;
    drawBall(p, ballX, ballY);
  } else if (t < 2.85) {
    // Fast break right -> pass -> jump shot & SWISH!
    const p1 = Math.min(1, (t - 0.75) / 1.0); // dribble down lane
    const pgX = 132 + p1 * 48;
    const pgY = 124 - Math.sin(p1 * Math.PI) * 6;
    const cutterX = 160 + p1 * 36;
    const cutterY = 108 + (t > 1.75 && t < 2.35 ? -Math.round(Math.sin(((t - 1.75) / 0.6) * Math.PI) * 12) : 0);
    const step = (f % 4 < 2) ? 1 : -1;
    drawCourtPlayer(p, pgX, pgY, RED, RED_T, '#d89c6c', t < 1.75 ? step : 0, t > 2.25);
    drawCourtPlayer(p, cutterX, cutterY, RED, RED_T, '#a86e46', t < 1.75 ? -step : 0, t >= 1.75);
    drawCourtPlayer(p, 92 + p1 * 40, 114, RED, RED_T, '#e8b890', step);
    drawCourtPlayer(p, 168 + p1 * 20, 122, BLU, BLU_T, '#f0c8a0', -step);
    drawCourtPlayer(p, 184 + p1 * 22, 112, BLU, BLU_T, '#8c5a38', step, t >= 1.85 && t < 2.25);
    drawCourtPlayer(p, 126 + p1 * 36, 132, BLU, BLU_T, '#c88c5c', -step);
    // Basketball trajectory: dribble -> pass -> arc into right hoop!
    if (t < 1.55) {
      const bounce = Math.abs(Math.sin(t * 14)) * 9;
      drawBall(p, pgX + 6, pgY - 2 - bounce);
    } else if (t < 1.82) {
      const u = (t - 1.55) / 0.27;
      drawBall(p, pgX + 6 + (cutterX - pgX - 6) * u, pgY - 8 + (cutterY - pgY) * u);
    } else if (t < 2.30) {
      const u = (t - 1.82) / 0.48;
      const bx = cutterX + (W - 15 - cutterX) * u;
      const by = (cutterY - 14) + (96 - (cutterY - 14)) * u - Math.sin(u * Math.PI) * 20;
      drawBall(p, bx, by);
    } else {
      const u = Math.min(1, (t - 2.30) / 0.45);
      drawBall(p, W - 15 - u * 4, 98 + u * 26);
    }
  } else {
    // Act 2: Lockdown freeze — players stop and look up at the hijacked Jumbotron!
    drawCourtPlayer(p, 180, 124, RED, RED_T, '#9a6e4c', 0, false);
    drawCourtPlayer(p, 196, 108, RED, RED_T, '#784e34', 0, false);
    drawCourtPlayer(p, 132, 114, RED, RED_T, '#a47e60', 0, false);
    drawCourtPlayer(p, 188, 122, BLU, BLU_T, '#a8886c', 0, false);
    drawCourtPlayer(p, 206, 112, BLU, BLU_T, '#64422a', 0, false);
    drawBall(p, W - 22, 125); // ball resting still on dark court
  }

  // 5. Giant Centre-Hung Jumbotron (top center x=72..168, y=4..44)
  p.R(118, 0, 4, 5, '#4c5064');
  p.R(70, 4, 100, 40, '#181a26');
  p.R(71, 5, 98, 2, '#f2c23e');
  p.R(74, 8, 92, 32, '#0a0c14');
  if (t < 2.85) {
    // Live Game Jumbotron
    p.R(76, 10, 88, 28, '#142048');
    drawPixText(p, 'Q1  11:48', 86, 13, '#ffe48a', 1);
    const home = t >= 2.25 ? '16' : '14';
    drawPixText(p, `NY ${home} - 12`, 84, 24, t >= 2.25 && (f % 2) ? '#ffffff' : '#ff6848', 2);
  } else if (t < 3.45) {
    // Crisp animated pixel TV static glitch!
    for (let sy = 10; sy < 38; sy += 2) {
      for (let sx = 76; sx < 164; sx += 4) {
        const n = ((sx * 19 + sy * 37 + f * 53) & 7);
        p.R(sx, sy, 4, 2, n < 2 ? '#e8eef8' : n < 5 ? '#586278' : '#181c2c');
      }
    }
  } else {
    // Hijacked crimson STANDBY / GROUND STOP + Director Standby silhouette!
    p.R(76, 10, 88, 28, '#460a14');
    p.R(76, 10, 88, 2, '#ff4848');
    // Mini Standby bust on left of Jumbotron
    p.R(81, 16, 14, 18, '#1a2448'); // navy blazer
    p.R(84, 12, 8, 7, '#e8c0a0');   // face
    p.R(83, 11, 10, 4, '#d0d4e0');  // silver hair
    p.R(82, 19, 12, 3, '#d82c3e');  // crimson scarf
    p.P(86, 15, '#141624'); p.P(90, 15, '#141624');
    drawPixText(p, 'GROUND', 102, 14, '#ff5a48', 1);
    drawPixText(p, 'STOP', 106, 22, '#ff5a48', 1);
    if ((f % 4) < 3) drawPixText(p, 'STANDBY', 100, 31, '#ffe48a', 1);
  }

  // 6. Heavy Steel Security Shutters slamming down at edges (t >= 4.0s)
  if (t >= 4.0) {
    const u = Math.min(1, (t - 4.0) / 0.45);
    const drop = Math.round(u * H);
    const drawShutter = (sx) => {
      p.R(sx, 0, 26, drop, '#383c4c');
      for (let sy = 4; sy < drop - 4; sy += 6) {
        p.R(sx + 2, sy, 22, 2, '#545a70');
        p.R(sx + 2, sy + 2, 22, 1, '#20222e');
      }
      // Yellow-black hazard bottom stripe
      if (drop >= 10) {
        p.R(sx, drop - 8, 26, 8, '#e8b430');
        for (let hx = sx; hx < sx + 24; hx += 6) p.R(hx, drop - 8, 3, 8, '#181a24');
      }
    };
    drawShutter(0);
    drawShutter(W - 26);
    if (u >= 0.95 && t < 4.7) {
      // Impact sparks!
      p.R(24, H - 6, 3, 2, '#fff8c8'); p.R(W - 27, H - 6, 3, 2, '#fff8c8');
    }
  }

  // Subtle letterbox bars for authentic cinema feel
  p.R(0, 0, W, 3, '#080910');
  p.R(0, H - 3, W, 3, '#080910');
  void dur;
}

/** Focused Jumbotron hijack + slamming shutters close-up (follows live in-world court freeze). */
export function drawArenaLockdownFrame(ctx, t, dur = 3.2) {
  const mapped = 2.86 + Math.min(1, Math.max(0, t / dur)) * 2.32;
  drawArenaTipoffFrame(ctx, mapped, 5.2);
}

// ═══════════════════════════════════════════════
// 2. GAME POINT — HOURGLASS & RIVAL FATE ARRIVAL (3.4s)
//    Follows the in-world lights-out & camera pan up to the scoreboard:
//    Golden hourglass turns & pours -> Lightning -> Rival Fate materializes!
// ═══════════════════════════════════════════════
export function drawArenaFateFrame(ctx, t, dur = 3.4) {
  const p = painter(ctx);
  const W = CUT_W, H = CUT_H;
  const f = Math.floor(t * 16);

  // Pitch-dark empty arena & dim hardwood court (lights already clicked off in-world!)
  p.R(0, 0, W, 76, '#080a14');
  p.R(0, 76, W, H - 76, '#2e2218');
  for (let y = 78; y < H; y += 6) p.R(0, y, W, 1, '#201610');
  p.R(119, 76, 2, H - 76, '#4a4648');
  ring(p, 120, 114, 16, '#4a4648');

  // Dead overhead light banks (already dark)
  for (const bx of [44, 120, 196]) {
    p.R(bx - 8, 8, 16, 4, '#242838');
    p.R(bx - 6, 10, 12, 2, '#10121c');
  }

  // Overhead Jumbotron: dark flicker -> glowing GOLDEN HOURGLASS pouring sand!
  p.R(84, 14, 72, 34, '#141624');
  p.R(86, 16, 68, 30, '#080910');
  if (t < 0.28) {
    // Brief warm glow ignition matching the in-world scoreboard flip
    dither(p, 88, 18, 64, 26, 'rgba(242,194,62,0.22)', 1);
  } else {
    // Soft golden glow behind the pouring pixel hourglass
    dither(p, 98, 17, 44, 28, 'rgba(242,194,62,0.14)', 1);
    const cx = 120, cy = 20;
    p.R(cx - 10, cy, 20, 2, '#d8dce6');
    p.R(cx - 10, cy + 20, 20, 2, '#d8dce6');
    pxLine(p, cx - 8, cy + 2, cx, cy + 11, '#a8b0c4');
    pxLine(p, cx + 8, cy + 2, cx, cy + 11, '#a8b0c4');
    pxLine(p, cx - 8, cy + 19, cx, cy + 11, '#a8b0c4');
    pxLine(p, cx + 8, cy + 19, cx, cy + 11, '#a8b0c4');
    const sand = Math.min(1, (t - 0.28) / 2.2);
    const topRows = Math.max(1, Math.round((1 - sand) * 6));
    const botRows = Math.max(1, Math.round(sand * 6));
    for (let r = 0; r < topRows; r++) p.R(cx - r - 1, cy + 9 - r, (r + 1) * 2, 1, '#f2c23e');
    for (let r = 0; r < botRows; r++) p.R(cx - (6 - r), cy + 19 - r, (6 - r) * 2 + 1, 1, '#f2c23e');
    p.R(cx, cy + 10, 1, 9, (f % 2) ? '#fff6c8' : '#f2c23e');
    // Drifting golden dust motes descending from the scoreboard toward half court
    for (let m = 0; m < 4; m++) {
      const mx = 108 + ((m * 11 + f * 3) % 24);
      const my = 48 + ((f * 2 + m * 14) % 44);
      p.P(mx, my, (f + m) % 2 ? '#ffe48a' : '#f2c23e');
    }
  }

  // Youssef on left side of court facing half court (with crisp dark pixel outline)
  const yx = 46, yy = 126;
  p.R(yx - 6, yy + 1, 12, 3, 'rgba(0,0,0,0.45)');
  p.R(yx - 5, yy - 22, 10, 23, '#10121e'); // dark silhouette outline
  p.R(yx - 4, yy - 12, 8, 8, '#b8945a');
  p.R(yx - 2, yy - 12, 4, 8, '#f0e6d2');
  p.P(yx - 3, yy - 11, '#2a221c'); p.P(yx - 1, yy - 9, '#2a221c'); p.P(yx + 1, yy - 7, '#f2c23e'); // camera strap
  p.R(yx - 3, yy - 4, 3, 5, '#2c3450'); p.R(yx + 1, yy - 4, 3, 5, '#2c3450');
  p.R(yx - 4, yy - 19, 8, 7, '#d9a070');
  p.P(yx + 2, yy - 16, '#141624'); // looking right toward half court
  p.R(yx - 5, yy - 21, 10, 4, '#2f62b8'); p.R(yx + 2, yy - 19, 6, 2, '#1e4286');
  p.P(yx, yy - 20, '#f2c23e');
  drawBall(p, yx + 10, yy - 3);

  // Rival Fate materializes at half court with golden lightning! (t >= 1.25s)
  if (t >= 1.25) {
    const u = Math.min(1, (t - 1.25) / 0.72);
    const fx = 158, fy = 124;
    // Violet aura pool
    disc(p, fx, fy + 2, Math.round(20 * u), Math.round(5 * u), '#281844');
    // Crackling pixel lightning bolts
    if (t < 2.45 || (f % 3 === 0)) {
      const shift = (f % 2) ? 3 : -3;
      pxLine(p, fx - 22, 48, fx - 14 + shift, 74, '#f2c23e');
      pxLine(p, fx - 14 + shift, 74, fx - 20, 98, '#fff6c8');
      pxLine(p, fx + 22, 52, fx + 15 - shift, 78, '#f2c23e');
      pxLine(p, fx + 15 - shift, 78, fx + 21, 102, '#ff4a5a');
    }
    // Hooded Rival Fate figure rising cleanly in pixel bands
    const rows = Math.round(34 * u);
    for (let r = 0; r < rows; r++) {
      const y = fy - rows + r;
      const half = Math.min(13, 5 + Math.floor(r * 0.28));
      p.R(fx - half, y, half * 2, 1, '#281f38');
      p.R(fx - half, y, 2, 1, '#483a62');
      p.R(fx + half - 2, y, 2, 1, '#140e1e');
    }
    if (u > 0.65) {
      // Hood void & burning crimson-gold eyes!
      p.R(fx - 7, fy - 36, 14, 10, '#281f38');
      p.R(fx - 5, fy - 33, 10, 7, '#0a0612');
      p.R(fx - 4, fy - 31, 3, 2, '#e83044'); p.P(fx - 3, fy - 31, '#ffe48a');
      p.R(fx + 1, fy - 31, 3, 2, '#e83044'); p.P(fx + 2, fy - 31, '#ffe48a');
      // Whipping crimson-gold scarf
      const whip = (f % 2) ? -1 : 1;
      p.R(fx - 8, fy - 25, 16, 3, '#c8283c'); p.R(fx - 8, fy - 24, 16, 1, '#f2c23e');
      p.R(fx + 8, fy - 25 + whip, 9, 2, '#c8283c'); p.R(fx + 15, fy - 26 + whip, 5, 2, '#f2c23e');
    }
    // Flash frame on materialization
    if (t >= 1.25 && t < 1.38) {
      p.R(0, 0, W, H, 'rgba(255,248,220,0.45)');
    }
  }

  p.R(0, 0, W, 3, '#080910');
  p.R(0, H - 3, W, 3, '#080910');
  void dur;
}

// ═══════════════════════════════════════════════
// 3. POKÉMON BW / PLATINUM STYLE "VS" CHALLENGER CUT-IN (1.45s)
//    Streaming speed-lines, Youssef vs Rival 64×64 portrait slide-in,
//    gleaming pixel VS badge & name banner!
// ═══════════════════════════════════════════════
const TYPE_BANNER_PAL = {
  WAVE: ['#14669c', '#2aa4d8', '#8ce8ff'],
  SPEED: ['#b82838', '#e64c58', '#ff9ea0'],
  GRAPH: ['#2c4a9c', '#4a76d8', '#9ec2ff'],
  GEAR: ['#3c4458', '#687492', '#b8c4dc'],
  SOUL: ['#b46820', '#e69834', '#ffe088'],
  GRIT: ['#8a3e20', '#c86034', '#f8a878'],
  FATE: ['#2a1a46', '#563488', '#f2c23e'],
  AIR: ['#2468a4', '#4aa4e4', '#b4e8ff'],
};

export function drawVsBannerFrame(ctx, t, dur = 1.45, opts = {}) {
  const p = painter(ctx);
  const W = CUT_W, H = CUT_H;
  const f = Math.floor(t * 20);
  const foeType = String(opts.foeType || 'SPEED').toUpperCase();
  const pal = TYPE_BANNER_PAL[foeType] || ['#2a3c74', '#4868b8', '#9ec4ff'];

  // Dark cinema backing
  p.R(0, 0, W, H, '#0c1020');

  // Top band (Youssef: royal blue) & bottom band (Rival: signature color)
  p.R(0, 14, W, 56, '#1e428c');
  p.R(0, 74, W, 58, pal[0]);
  // Crisp white/gold divider stripe
  p.R(0, 12, W, 2, '#f2c23e');
  p.R(0, 70, W, 4, '#0c1020');
  p.R(0, 71, W, 2, '#fff4c4');
  p.R(0, 132, W, 2, '#f2c23e');

  // Rapid streaming pixel speed-lines in opposite directions!
  for (let i = 0; i < 14; i++) {
    const ly = 18 + ((i * 11) % 48);
    const lx = ((i * 43 + f * 18) % (W + 40)) - 40;
    p.R(lx, ly, 26 + (i % 3) * 10, 2, i % 2 ? '#3e74d4' : '#7cb4ff');
  }
  for (let i = 0; i < 14; i++) {
    const ry = 78 + ((i * 11) % 50);
    const rx = W - (((i * 37 + f * 20) % (W + 44)) - 22);
    p.R(rx, ry, 28 + (i % 3) * 12, 2, i % 2 ? pal[1] : pal[2]);
  }

  // Slide-in easing (stepped GBA snap!)
  const slide = Math.min(1, t / 0.28);
  const ease = 1 - Math.pow(1 - slide, 3);

  // Left: Youssef pixel hero bust sliding in from left
  const yx = Math.round(-56 + ease * 78);
  // Crisp framed DS Pokémon hero portrait
  p.R(yx - 4, 17, 54, 50, '#0c1020');
  p.R(yx - 2, 19, 50, 46, '#224ea8');
  p.R(yx + 6, 44, 32, 21, '#181c2c'); // torso outline
  p.R(yx + 8, 45, 28, 20, '#b8945a'); p.R(yx + 9, 45, 7, 19, '#d6b276');
  p.R(yx + 15, 45, 14, 20, '#f4f0e8'); p.R(yx + 17, 45, 10, 3, '#b47a4e');
  pxLine(p, yx + 12, 46, yx + 30, 64, '#1a1e2c'); // A7III camera strap
  p.R(yx + 21, 55, 4, 3, '#f2c23e'); // brass buckle
  // Head + hair sideburns + crisp eyes + cap with outline
  p.R(yx + 8, 27, 28, 18, '#181c2c');
  p.R(yx + 10, 28, 24, 16, '#d9a070'); p.R(yx + 11, 29, 18, 12, '#e8b688'); p.R(yx + 10, 41, 24, 3, '#b47a4e');
  p.R(yx + 10, 29, 3, 8, '#261b17'); p.R(yx + 31, 29, 3, 8, '#261b17'); // sideburns
  p.R(yx + 14, 33, 3, 4, '#141828'); p.R(yx + 27, 33, 3, 4, '#141828');
  p.P(yx + 14, 33, '#ffffff'); p.P(yx + 27, 33, '#ffffff');
  p.R(yx + 19, 40, 6, 1, '#8c5a38'); // confident smile
  p.R(yx + 6, 19, 32, 11, '#181c2c');
  p.R(yx + 8, 20, 28, 9, '#2f62b8'); p.R(yx + 11, 20, 12, 3, '#5a8ee8');
  p.R(yx + 19, 23, 6, 3, '#f2c23e'); p.P(yx + 20, 23, '#fff6c8');
  p.R(yx + 5, 28, 34, 3, '#1a3b7a'); p.R(yx + 7, 27, 30, 2, '#2f62b8');

  // Youssef name tag on top-right
  if (slide > 0.5) {
    drawPixText(p, opts.playerName || 'YOUSSEF', 86, 30, '#ffffff', 2, '#102048');
    drawPixText(p, 'CHALLENGER', 88, 46, '#ffe48a', 1, '#102048');
  }

  // Right: Rival 64×64 pixel canvas sliding in from right!
  const rx = Math.round(W + 10 - ease * 84);
  p.R(rx - 4, 76, 62, 54, '#0c1020');
  p.R(rx - 2, 78, 58, 50, pal[1]);
  if (opts.foeCanvas && opts.foeCanvas.width > 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(opts.foeCanvas, 0, 0, opts.foeCanvas.width, opts.foeCanvas.height, rx + 2, 79, 48, 48);
  }
  // Rival name & title on bottom-left
  if (slide > 0.5) {
    const fName = String(opts.foeName || 'RIVAL').slice(0, 14);
    const fSub = String(opts.foeSub || '').slice(0, 20);
    drawPixText(p, fName, 14, 88, '#ffffff', 2, '#0c0e1c');
    if (fSub) drawPixText(p, fSub, 14, 106, '#ffe48a', 1, '#0c0e1c');
  }

  // Center giant pixel VS emblem popping in with pixel sparks!
  if (t >= 0.22) {
    const pop = t < 0.34 ? 1 : 0;
    const vx = 120, vy = 72;
    disc(p, vx, vy, 20 + pop * 3, 14 + pop * 2, '#0c1020');
    disc(p, vx, vy, 18 + pop * 2, 12 + pop * 1, '#f2c23e');
    disc(p, vx, vy, 15, 10, '#c8283c');
    drawPixText(p, 'VS', vx - 8, vy - 5, '#ffffff', 2, '#5a101a');
    // Twinkling star sparks around VS
    const sp = (f % 4);
    for (const [sx, sy] of [[vx - 24, vy - 12], [vx + 22, vy + 10], [vx + 20, vy - 14], [vx - 22, vy + 12]]) {
      p.R(sx, sy + (sp & 1), 2, 2, '#fff8c8');
    }
  }

  // Impact white flash right at pop-in & closing shutter prep
  if (t >= 0.22 && t < 0.29) p.R(0, 0, W, H, 'rgba(255,255,255,0.5)');
  if (t > dur - 0.14) p.R(0, 0, W, H, 'rgba(12,16,32,0.55)');
}

// ═══════════════════════════════════════════════
// 4. ANIMATED PIXEL TRAVEL SCENERY (for fly.js!)
//    Vehicles: 'plane' | 'boat' | 'car' | 'train'
// ═══════════════════════════════════════════════
export function drawTravelSceneFrame(ctx, t, vehicle = 'plane') {
  const p = painter(ctx);
  const W = CUT_W, H = CUT_H;
  const f = Math.floor(t * 20);

  if (vehicle === 'boat') {
    // Sunlit ocean sky + scrolling layered waves + pixel seagulls + bobbing ferry!
    const sky = ['#4292e2', '#64b2f0', '#96d2fa', '#caeaff'];
    for (let i = 0; i < 4; i++) {
      p.R(0, i * 18, W, 18, sky[i]);
      if (i < 3) dither(p, 0, i * 18 + 15, W, 3, sky[i + 1], 1);
    }
    // Scrolling clouds
    for (let i = 0; i < 3; i++) {
      const cx = W + 30 - (((f * 2 + i * 95) % (W + 70)));
      const cy = 16 + i * 12;
      disc(p, cx, cy, 16, 6, '#e0f2ff');
      disc(p, cx, cy - 2, 12, 5, '#ffffff');
    }
    // Flapping pixel seagulls
    for (let i = 0; i < 3; i++) {
      const gx = W + 20 - (((f * 3 + i * 80) % (W + 40)));
      const gy = 26 + i * 9 + ((f + i) % 4 < 2 ? -1 : 1);
      const wing = ((f + i) % 4 < 2) ? -2 : 1;
      p.R(gx - 2, gy + wing, 2, 1, '#ffffff'); p.R(gx, gy, 2, 1, '#e8edf4'); p.R(gx + 2, gy + wing, 2, 1, '#ffffff');
    }
    // Deep & shallow scrolling ocean waves
    p.R(0, 72, W, H - 72, '#286cc2');
    for (let row = 0; row < 6; row++) {
      const wy = 76 + row * 12;
      const spd = 2 + row;
      p.R(0, wy, W, 5, row % 2 ? '#3482d6' : '#2460b2');
      for (let x = -((f * spd) % 32); x < W; x += 32) {
        p.R(x + 4, wy + 1, 10, 1, '#84d0ff');
        p.R(x + 6, wy, 4, 1, '#e8faff');
      }
    }
    // Pixel ferry plowing right with bow-spray & wake!
    const bx = 92, by = 92 + ((f % 6 < 3) ? -1 : 1);
    // White wake behind boat
    for (let w = 0; w < 5; w++) {
      const wx = bx - 8 - w * 12 - (f % 4) * 2;
      p.R(wx, by + 16 + (w % 2), 9, 2, '#eefaff');
    }
    p.R(bx, by + 10, 52, 8, '#c8343c'); p.R(bx + 2, by + 16, 48, 3, '#1e2438');
    p.R(bx + 4, by + 2, 42, 9, '#f6f2e8'); p.R(bx + 12, by - 4, 24, 6, '#ffffff');
    for (let x = bx + 8; x < bx + 42; x += 7) p.R(x, by + 4, 4, 3, '#3c7ec8');
    p.R(bx + 20, by - 10, 6, 6, '#e8503c'); p.R(bx + 20, by - 10, 6, 2, '#1e2438'); // funnel
    // Puffing pixel smoke
    disc(p, bx + 16 - (f % 10), by - 14 - (f % 6), 3, 2, 'rgba(244,248,255,0.75)');
    // Bow spray
    p.R(bx + 50, by + 14 - (f % 3), 4, 3, '#ffffff');
    p.P(bx + 55, by + 12 - (f % 4), '#eefaff');
    return;
  }

  if (vehicle === 'car' || vehicle === 'train') {
    const rail = vehicle === 'train';
    // Sky + distant mountain/sea parallax
    p.R(0, 0, W, 24, '#4c9ce8'); p.R(0, 24, W, 24, '#76bcf6'); p.R(0, 48, W, 24, '#b0dcff');
    // Distant mountains (slow parallax)
    for (let x = 0; x < W; x += 2) {
      const mx = x + Math.floor(f * 0.5);
      const mh = 12 + Math.round(Math.abs(Math.sin(mx * 0.03) * 16 + Math.cos(mx * 0.07) * 8));
      p.R(x, 72 - mh, 2, mh, rail ? '#6c88a8' : '#4a7294');
    }
    if (rail) {
      // Sparkling coastal sea + stone viaduct
      p.R(0, 72, W, 28, '#2e82d4');
      for (let x = -((f * 3) % 28); x < W; x += 28) p.R(x + 4, 82, 10, 1, '#98e0ff');
      p.R(0, 96, W, 54, '#a89c8a');
      for (let x = -((f * 6) % 44); x < W; x += 44) {
        p.R(x + 8, 106, 26, 44, '#2466b4'); // viaduct arches over water
        disc(p, x + 21, 108, 13, 8, '#2466b4');
      }
      p.R(0, 94, W, 4, '#5a5e6c'); // rails
      // Express pixel train gliding right!
      const tx = 44, ty = 72 + ((f % 4 === 0) ? -1 : 0);
      p.R(tx, ty + 6, 140, 16, '#f0f2f8'); p.R(tx, ty + 14, 140, 3, '#c8343c');
      p.R(tx + 136, ty + 8, 10, 14, '#f0f2f8'); p.R(tx + 140, ty + 10, 5, 5, '#3c68a4'); // nose
      for (let x = tx + 8; x < tx + 132; x += 14) p.R(x, ty + 9, 9, 5, '#5ca4e4');
      p.R(tx, ty + 21, 144, 3, '#2c3040');
    } else {
      // Green roadside verge + zipping trees (pines & autumn maples!)
      p.R(0, 72, W, 24, '#5aae44');
      for (let i = 0; i < 6; i++) {
        const tx = W + 20 - (((f * 5 + i * 48) % (W + 48)));
        const maple = i % 2 === 0;
        p.R(tx + 5, 76, 3, 10, '#6a3e22');
        disc(p, tx + 6, 70, 8, 8, maple ? '#d8502c' : '#2d7a3c');
        disc(p, tx + 4, 67, 4, 4, maple ? '#f2a838' : '#4fa652');
      }
      // Asphalt highway + zipping dashed yellow centerline
      p.R(0, 94, W, 42, '#444854');
      p.R(0, 94, W, 2, '#d8dce4'); p.R(0, 134, W, 2, '#d8dce4');
      for (let x = -((f * 8) % 36); x < W; x += 36) p.R(x, 113, 18, 3, '#f2c23e');
      p.R(0, 136, W, 14, '#4c943c');
      // Crew's teal hatchback cruising right with roof surfboard!
      const cx = 92, cy = 94 + ((f % 4 === 0) ? -1 : 0);
      p.R(cx + 2, cy + 20, 44, 3, 'rgba(0,0,0,0.35)');
      p.R(cx + 2, cy + 10, 44, 9, '#2ea49e'); p.R(cx + 2, cy + 10, 44, 2, '#58d4cc');
      p.R(cx + 8, cy + 3, 26, 8, '#2ea49e');
      p.R(cx + 10, cy + 5, 9, 5, '#a8e4fc'); p.R(cx + 21, cy + 5, 10, 5, '#a8e4fc');
      p.R(cx + 4, cy + 0, 36, 3, '#f6ead0'); p.R(cx + 10, cy + 1, 24, 1, '#e85a3c'); // surfboard!
      disc(p, cx + 11, cy + 19, 4, 4, '#1a1c24'); p.R(cx + 10, cy + 18, 2, 2, '#c8ccd4');
      disc(p, cx + 35, cy + 19, 4, 4, '#1a1c24'); p.R(cx + 34, cy + 18, 2, 2, '#c8ccd4');
    }
    return;
  }

  // Default: 'plane' — sunlit high-altitude flight over scrolling clouds & ocean!
  const sky = ['#2d78d4', '#4a98e8', '#78bef6', '#b4e0ff'];
  for (let i = 0; i < 4; i++) {
    p.R(0, i * 26, W, i === 3 ? 30 : 26, sky[i]);
    if (i < 3) dither(p, 0, i * 26 + 22, W, 4, sky[i + 1], 1);
  }
  // Distant sunlit sea & shimmering horizon + green landmass far below
  p.R(0, 108, W, 2, '#d8f4ff');
  p.R(0, 110, W, 40, '#2466b8');
  for (let x = -((f * 2) % 30); x < W; x += 30) p.R(x + 4, 113, 10, 1, '#68b6f2');
  for (let i = 0; i < 3; i++) {
    const lx = W + 40 - (((f * 2 + i * 110) % (W + 120)));
    disc(p, lx, 134, 34, 10, '#4a9c46');
    disc(p, lx + 4, 132, 24, 6, '#66b856');
  }
  // Far & near parallax scrolling pixel clouds
  for (let i = 0; i < 5; i++) {
    const cx = W + 40 - (((f * 3 + i * 64) % (W + 80)));
    const cy = 22 + (i % 3) * 26;
    disc(p, cx, cy, 20, 7, '#dceefa');
    disc(p, cx - 4, cy - 2, 14, 6, '#ffffff');
    disc(p, cx + 8, cy - 1, 10, 5, '#ffffff');
  }
  // Pixel jet cruising right with crisp dark outline & animated white contrail!
  const px = 98, py = 54 + Math.round(Math.sin(t * 4) * 3);
  for (let k = 0; k < 7; k++) {
    const tx = px - 10 - k * 14 - (f % 4) * 2;
    p.R(tx, py + 7, 10, k < 3 ? 2 : 1, 'rgba(255,255,255,0.8)');
  }
  // Upper wing (behind fuselage) + dark outline
  p.R(px + 15, py - 3, 12, 8, '#1a243c');
  p.R(px + 16, py - 2, 10, 7, '#d4dce8');
  // Tail fin + fuselage silhouette outline
  p.R(px - 1, py, 8, 9, '#1a243c');
  p.R(px + 1, py + 4, 40, 9, '#1a243c');
  p.R(px + 38, py + 5, 7, 7, '#1a243c');
  // Tail fin + fuselage + cockpit + airline stripe + windows
  p.R(px, py + 1, 6, 7, '#d8383c'); p.R(px + 1, py + 2, 2, 4, '#f25858');
  p.R(px + 2, py + 5, 38, 7, '#f4f6fa'); p.R(px + 2, py + 5, 36, 1, '#ffffff');
  p.R(px + 38, py + 6, 6, 5, '#f4f6fa'); p.R(px + 36, py + 7, 5, 2, '#1e3c78'); p.P(px + 39, py + 7, '#78c4ff'); // cockpit
  p.R(px + 4, py + 9, 35, 2, '#2f62b8'); // airline livery stripe
  for (let wx = px + 10; wx <= px + 30; wx += 4) p.R(wx, py + 7, 2, 1, '#5ca8e8'); // cabin windows
  // Lower foreground wing + dark outline
  p.R(px + 13, py + 11, 14, 10, '#1a243c');
  p.R(px + 14, py + 12, 12, 8, '#c8d2e0'); p.R(px + 14, py + 12, 12, 2, '#eef2f8');
  // Near fast foreground clouds
  for (let i = 0; i < 2; i++) {
    const cx = W + 40 - (((f * 7 + i * 140) % (W + 100)));
    disc(p, cx, 102 + i * 16, 26, 8, '#ffffff');
  }
}

// ═══════════════════════════════════════════════
// 5. STEPPED PIXEL IRIS WIPE (for smooth doorway/room transitions!)
//    progress: 0 = fully open, 1 = fully closed black
// ═══════════════════════════════════════════════
/**
 * The doorway iris: progress 0 = fully open, 1 = closed. (fx, fy) is the
 * centre as a fraction of the frame (Youssef's spot on screen; default the
 * middle), so the circle closes on him and opens on him again.
 */
export function drawIrisWipeFrame(ctx, progress, fx = 0.5, fy = 0.5) {
  const W = CUT_W, H = CUT_H;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0c101c';
  ctx.fillRect(0, 0, W, H);
  const openFrac = Math.max(0, 1 - progress);
  if (openFrac <= 0.02) return;
  const cx = Math.round(Math.max(0, Math.min(1, fx)) * W) & ~1;
  const cy = Math.round(Math.max(0, Math.min(1, fy)) * H) & ~1;
  const maxR = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 4;
  // Quantize radius to 4px steps for crisp retro iris steps
  const r = Math.round((openFrac * maxR) / 4) * 4;
  const r2 = r * r;
  ctx.globalCompositeOperation = 'destination-out';
  for (let y = 0; y < H; y += 2) {
    const dy = y - cy;
    const rem = r2 - dy * dy;
    if (rem <= 0) continue;
    const dx = Math.floor(Math.sqrt(rem) / 2) * 2;
    ctx.fillRect(cx - dx, y, dx * 2, 2);
  }
  ctx.globalCompositeOperation = 'source-over';
}
