// ═══════════════════════════════════════════════
// DREAM DECOR — Chapter 6's scenery layer (renderer
// setDecor): the five dreams' strange skies and the
// fridge glowing at night. Drawn in world pixels with
// fillRect only, in the game's procedural pixel style.
//
//   createDreamDecor({ crossing }) → decor
//   decor.set({ fridge?, ball?, fateAt? })   what to show right now
//     fridge  the house fridge glows (a dream is waiting)
//     ball    the ball still lies on the dark court (dream 5)
//   Per map (view.map): dream_coxbay (whales across a starry sky, Fate a
//   dot on the horizon), dream_hopewell (the sea hanging overhead, the
//   lighthouse with Fate on top, the car driving itself along the seabed
//   road), dream_amsterdam (a canal upside down across the top of the view,
//   bicycles riding it; Fate on the bridge crossed last), dream_tangier
//   (the far shore across the strait, swapped), arena (the ball).
// ═══════════════════════════════════════════════

import { fateBridge } from '../game/dreams.js';
import { COXBAY_ROWS, HOPEWELL_LIGHT } from '../game/maps/dreams.js';
import { NEWYORK_DREAM } from '../game/dreams.js';

const TILE = 16;
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h >>> 0) / 4294967296; };
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

function whale(g, x, y, s, t) {
  const tail = Math.sin(t * 2) > 0 ? -2 : 2;
  rect(g, '#2a3f7a', x, y, 22 * s, 7 * s);
  rect(g, '#2a3f7a', x + 3 * s, y - 2 * s, 14 * s, 2 * s);
  rect(g, '#9fb4ea', x + 2 * s, y + 5 * s, 16 * s, 2 * s);
  rect(g, '#2a3f7a', x - 5 * s, y + (1 + tail) * s, 5 * s, 3 * s);
  rect(g, '#eef3ff', x + 18 * s, y + 2 * s, 1 * s, 1 * s);
}

function starSky(g, v, rows, t) {
  for (let y = v.y0; y <= v.y1; y++) {
    if (y < 0 || y >= rows) continue;
    for (let x = v.x0; x <= v.x1; x++) {
      const px = x * TILE, py = y * TILE;
      rect(g, y < 2 ? '#0b0f33' : '#121a4c', px, py, TILE, TILE);
      for (let k = 0; k < 2; k++) {
        const h = hash(x * 3 + k, y * 7 + k);
        if (h < 0.55) continue;
        const tw = (Math.sin(t * (1 + h * 3) + h * 40) + 1) / 2;
        rect(g, tw > 0.5 ? '#ffffff' : '#9aa8ff', px + Math.floor(hash(x, y + k) * 15), py + Math.floor(hash(y, x + k) * 15), 1, 1);
      }
    }
  }
}

export function createDreamDecor({ crossing = () => null } = {}) {
  let opts = { fridge: false, ball: false, arenaShow: null };
  const lerp = (a, b, u) => a + (b - a) * Math.max(0, Math.min(1, u));

  function drawCourtBall(g, x, y, z = 0) {
    const bx = Math.round(x), by = Math.round(y), bz = Math.max(0, Math.round(z));
    // Ground shadow
    const sw = bz > 14 ? 4 : 6;
    rect(g, 'rgba(0,0,0,0.38)', bx - (sw >> 1), by - 1, sw, 2);
    // 6x6 crisp pixel basketball with dark outline & seams
    const oy = by - 5 - bz;
    rect(g, '#18100c', bx - 3, oy - 1, 6, 8);
    rect(g, '#18100c', bx - 4, oy, 8, 6);
    rect(g, '#e87822', bx - 3, oy, 6, 6);
    rect(g, '#ffb44c', bx - 2, oy + 1, 2, 2);
    rect(g, '#5a2410', bx, oy, 1, 6);
    rect(g, '#5a2410', bx - 3, oy + 3, 6, 1);
  }

  function drawHooper(g, x, y, jersey, trim, skin, step = 0, jump = 0, armsUp = false) {
    const px = Math.round(x), py = Math.round(y), j = Math.max(0, Math.round(jump));
    // Hardwood shadow
    rect(g, 'rgba(0,0,0,0.34)', px - 4, py + 1, 8, 3);
    const ty = py - j;
    // Crisp dark silhouette
    rect(g, '#121522', px - 4, ty - 14, 8, 15);
    // Head + hair
    rect(g, skin, px - 3, ty - 13, 6, 5);
    rect(g, '#1a1822', px - 3, ty - 14, 6, 2);
    rect(g, '#121522', px - 2, ty - 11, 1, 1);
    rect(g, '#121522', px + 1, ty - 11, 1, 1);
    // Jersey + trim stripe
    rect(g, jersey, px - 3, ty - 8, 6, 5);
    rect(g, trim, px - 2, ty - 6, 4, 1);
    // Arms (raised on jump shots / tips / cheers)
    if (armsUp) {
      rect(g, skin, px - 5, ty - 13, 2, 5);
      rect(g, skin, px + 3, ty - 13, 2, 5);
    } else {
      rect(g, skin, px - 5, ty - 8, 2, 4);
      rect(g, skin, px + 3, ty - 8, 2, 4);
    }
    // Shorts + animated legs & white sneakers
    rect(g, jersey, px - 3, ty - 3, 6, 2);
    const lOff = step === 1 ? -1 : step === -1 ? 1 : 0;
    const rOff = -lOff;
    rect(g, skin, px - 3, ty - 1 + lOff, 2, 2);
    rect(g, skin, px + 1, ty - 1 + rOff, 2, 2);
    rect(g, '#f4f6fa', px - 3, ty + 1 + lOff, 2, 1);
    rect(g, '#f4f6fa', px + 1, ty + 1 + rOff, 2, 1);
  }

  function drawSwish(g, x, y, u) {
    if (u < 0 || u > 0.65) return;
    const rx = Math.round(x), ry = Math.round(y);
    const sway = Math.round(Math.sin(u * 26) * 2);
    rect(g, '#ffffff', rx - 3 + sway, ry + 1, 6, 2);
    rect(g, '#ffe48a', rx - 5, ry - 4, 2, 2);
    rect(g, '#ffe48a', rx + 4, ry - 3, 2, 2);
    rect(g, '#ffffff', rx, ry - 6, 2, 2);
  }

  function drawArenaLive(g, t, show) {
    if (!show) return;
    if (show.t0 == null) show.t0 = t;
    const RED = '#d8323e', RED_T = '#ffe48a';
    const BLU = '#2660c4', BLU_T = '#f4f6fa';
    const RIM_R = { x: 452, y: 196 };

    if (show.mode === 'gamepoint_dribble') {
      const bx = 16 * TILE + 17, by = 15 * TILE + 12;
      if (show.phase === 'still') {
        drawCourtBall(g, bx + 2, by + 2, 0);
      } else if (show.phase === 'rise') {
        const e = Math.min(1, Math.max(0, t - (show.phaseT0 ?? t)) / 0.55);
        drawCourtBall(g, bx - 4 * e, by - 2 * e, Math.round(12 * e));
      } else {
        const bounce = Math.abs(Math.sin((t - show.t0) * 6.5)) * 10;
        drawCourtBall(g, bx, by, bounce);
      }
      return;
    }

    if (show.mode === 'fate_hourglass') {
      // Keep the quiet basketball resting beside Youssef while golden sand streams from the scoreboard above
      drawCourtBall(g, 16 * TILE + 19, 15 * TILE + 14, 0);
      return;
    }

    if (show.mode === 'fate_arrive' || show.mode === 'fate_aura') {
      const fx = 16 * TILE + 8, fy = 12 * TILE + 13;
      const e = show.mode === 'fate_arrive' ? Math.max(0, t - show.t0) : 2.0;
      const grow = Math.min(1, e / 0.65);
      const pulse = Math.round(Math.sin(t * 4) * 2);
      const rw = Math.round((14 + pulse) * grow);
      const rh = Math.max(2, Math.round(4 * grow));
      rect(g, 'rgba(42,20,76,0.72)', fx - rw, fy - rh, rw * 2, rh * 2);
      rect(g, 'rgba(242,194,62,0.5)', fx - Math.round(10 * grow), fy - Math.max(1, rh - 1), Math.round(20 * grow), Math.max(2, (rh - 1) * 2));
      drawCourtBall(g, 16 * TILE + 19, 15 * TILE + 14, 0);
      return;
    }

    // Live 5v5 basketball on the real Arena hardwood ('tipoff' / 'freeze' / 'lockdown_fx')
    const frozen = show.mode === 'freeze' || show.mode === 'lockdown_fx';
    const rawE = frozen ? (show.freezeE ?? 4.8) : Math.max(0, t - show.t0);
    if (!frozen) show.freezeE = rawE;
    const step = frozen ? 0 : (Math.floor(rawE * 10) % 2 ? 1 : -1);

    // After Play 1 (0..3.4s) + Play 2 (3.4..6.8s), smoothly loop Play 2 & Play 3 (3.4..10.2s)
    const e = rawE < 6.8 ? rawE : 3.4 + ((rawE - 3.4) % 6.8);
    let players = [];
    let ball = { x: 264, y: 200, z: 0 };
    let swishAge = -1;

    if (e < 3.4) {
      // PLAY 1: Tip-Off at centre circle -> Fast break -> Wing jump shot -> SWISH!
      if (e < 1.05) {
        const u = e / 1.05;
        const j = Math.round(Math.sin(u * Math.PI) * 12);
        players = [
          [254, 200, RED, RED_T, '#c88c5c', 0, j, u > 0.2],
          [274, 200, BLU, BLU_T, '#8c5a38', 0, j, u > 0.2],
          [214, 174, RED, RED_T, '#e8b890', 0, 0, false],
          [226, 226, RED, RED_T, '#d89c6c', 0, 0, false],
          [298, 172, RED, RED_T, '#a86e46', 0, 0, false],
          [310, 224, BLU, BLU_T, '#f0c8a0', 0, 0, false],
          [238, 162, BLU, BLU_T, '#b87c52', 0, 0, false],
          [294, 238, BLU, BLU_T, '#d49a6a', 0, 0, false],
          [264, 184, '#e8ecf2', '#1c2030', '#e0b088', 0, 0, u < 0.45], // Referee!
        ];
        ball = {
          x: u < 0.65 ? 264 : lerp(264, 298, (u - 0.65) / 0.35),
          y: u < 0.65 ? 200 : lerp(200, 176, (u - 0.65) / 0.35),
          z: Math.round(Math.sin(Math.min(1, u / 0.85) * Math.PI) * 28),
        };
      } else if (e < 2.25) {
        const u = (e - 1.05) / 1.2;
        const pgX = lerp(298, 368, u), pgY = lerp(176, 212, u);
        const wingX = lerp(254, 396, u), wingY = lerp(200, 168, u);
        players = [
          [pgX, pgY, RED, RED_T, '#a86e46', step, 0, false],
          [wingX, wingY, RED, RED_T, '#c88c5c', -step, 0, false],
          [lerp(226, 336, u), lerp(226, 242, u), RED, RED_T, '#d89c6c', step, 0, false],
          [lerp(214, 296, u), lerp(174, 186, u), RED, RED_T, '#e8b890', -step, 0, false],
          [lerp(274, 384, u), lerp(200, 206, u), BLU, BLU_T, '#8c5a38', -step, 0, false],
          [lerp(310, 408, u), lerp(224, 178, u), BLU, BLU_T, '#f0c8a0', step, 0, false],
          [lerp(294, 356, u), lerp(238, 236, u), BLU, BLU_T, '#d49a6a', -step, 0, false],
          [lerp(238, 324, u), lerp(162, 180, u), BLU, BLU_T, '#b87c52', step, 0, false],
        ];
        if (u < 0.78) {
          ball = { x: pgX + 7, y: pgY + 1, z: Math.abs(Math.sin(e * 13)) * 10 };
        } else {
          const pu = (u - 0.78) / 0.22;
          ball = { x: lerp(pgX + 7, wingX, pu), y: lerp(pgY, wingY, pu), z: 6 + Math.sin(pu * Math.PI) * 8 };
        }
      } else {
        const u = (e - 2.25) / 1.15;
        const shotJ = u < 0.45 ? Math.round(Math.sin((u / 0.45) * Math.PI) * 11) : 0;
        const defJ = u > 0.08 && u < 0.48 ? Math.round(Math.sin(((u - 0.08) / 0.4) * Math.PI) * 9) : 0;
        const cheer = u > 0.62;
        players = [
          [368, 212, RED, RED_T, '#a86e46', 0, 0, cheer],
          [396, 168, RED, RED_T, '#c88c5c', 0, shotJ, u < 0.48 || cheer],
          [346, 242, RED, RED_T, '#d89c6c', 0, 0, cheer],
          [304, 186, RED, RED_T, '#e8b890', 0, 0, false],
          [388, 206, BLU, BLU_T, '#8c5a38', 0, 0, false],
          [410, 176, BLU, BLU_T, '#f0c8a0', 0, defJ, defJ > 2],
          [360, 236, BLU, BLU_T, '#d49a6a', 0, 0, false],
          [328, 180, BLU, BLU_T, '#b87c52', 0, 0, false],
        ];
        if (u < 0.62) {
          const su = u / 0.62;
          ball = { x: lerp(396, RIM_R.x, su), y: lerp(168, RIM_R.y, su), z: 10 + Math.sin(su * Math.PI) * 28 };
        } else {
          const du = (u - 0.62) / 0.38;
          swishAge = du * 0.6;
          ball = { x: RIM_R.x - 4 * du, y: RIM_R.y + 8 * du, z: Math.max(0, 10 * (1 - du)) };
        }
      }
    } else if (e < 6.8) {
      // PLAY 2: Blue brings it up -> Midcourt steal by Red -> Corner step-back THREE -> SWISH!
      const p = e - 3.4;
      if (p < 1.35) {
        const u = p / 1.35;
        const bpgX = lerp(418, 276, u), bpgY = lerp(206, 212, u);
        const stealX = lerp(334, 284, u), stealY = lerp(188, 206, u);
        players = [
          [bpgX, bpgY, BLU, BLU_T, '#f0c8a0', -step, 0, false],
          [lerp(390, 234, u), lerp(172, 166, u), BLU, BLU_T, '#8c5a38', step, 0, false],
          [lerp(372, 248, u), lerp(240, 244, u), BLU, BLU_T, '#d49a6a', -step, 0, false],
          [lerp(350, 294, u), lerp(196, 184, u), BLU, BLU_T, '#b87c52', step, 0, false],
          [stealX, stealY, RED, RED_T, '#a86e46', step, 0, u > 0.85],
          [lerp(368, 378, u), lerp(236, 248, u), RED, RED_T, '#d89c6c', -step, 0, false],
          [lerp(322, 344, u), lerp(164, 174, u), RED, RED_T, '#c88c5c', step, 0, false],
          [lerp(280, 312, u), lerp(204, 198, u), RED, RED_T, '#e8b890', -step, 0, false],
        ];
        ball = { x: bpgX - 6, y: bpgY + 2, z: Math.abs(Math.sin(p * 13)) * 9 };
      } else if (p < 2.15) {
        const u = (p - 1.35) / 0.8;
        players = [
          [lerp(276, 326, u), 212, BLU, BLU_T, '#f0c8a0', step, 0, false],
          [lerp(234, 290, u), 172, BLU, BLU_T, '#8c5a38', -step, 0, false],
          [lerp(248, 356, u), 244, BLU, BLU_T, '#d49a6a', step, 0, false],
          [lerp(294, 344, u), 188, BLU, BLU_T, '#b87c52', -step, 0, false],
          [lerp(284, 336, u), 206, RED, RED_T, '#a86e46', step, 0, false],
          [382, 248, RED, RED_T, '#d89c6c', 0, 0, u > 0.7],
          [lerp(344, 392, u), 174, RED, RED_T, '#c88c5c', step, 0, false],
          [lerp(312, 356, u), 198, RED, RED_T, '#e8b890', -step, 0, false],
        ];
        ball = { x: lerp(284, 382, u), y: lerp(206, 248, u), z: 6 + Math.sin(u * Math.PI) * 14 };
      } else {
        const u = (p - 2.15) / 1.25;
        const shotJ = u < 0.42 ? Math.round(Math.sin((u / 0.42) * Math.PI) * 10) : 0;
        const cheer = u > 0.6;
        players = [
          [332, 212, BLU, BLU_T, '#f0c8a0', 0, 0, false],
          [304, 176, BLU, BLU_T, '#8c5a38', 0, 0, false],
          [370, 240, BLU, BLU_T, '#d49a6a', 0, shotJ > 2 ? 7 : 0, shotJ > 2],
          [356, 192, BLU, BLU_T, '#b87c52', 0, 0, false],
          [342, 206, RED, RED_T, '#a86e46', 0, 0, cheer],
          [382, 248, RED, RED_T, '#d89c6c', 0, shotJ, u < 0.45 || cheer],
          [398, 174, RED, RED_T, '#c88c5c', 0, 0, cheer],
          [360, 198, RED, RED_T, '#e8b890', 0, 0, false],
        ];
        if (u < 0.6) {
          const su = u / 0.6;
          ball = { x: lerp(382, RIM_R.x, su), y: lerp(248, RIM_R.y, su), z: 10 + Math.sin(su * Math.PI) * 32 };
        } else {
          const du = (u - 0.6) / 0.4;
          swishAge = du * 0.6;
          ball = { x: RIM_R.x - 5 * du, y: RIM_R.y + 10 * du, z: Math.max(0, 10 * (1 - du)) };
        }
      }
    } else {
      // PLAY 3: Pick-and-roll drive down the lane -> Lob layup -> SWISH!
      const p = e - 6.8;
      const u = Math.min(1, p / 2.2);
      const drvX = lerp(248, 412, u), drvY = lerp(196, 196, u);
      const layJ = p > 1.7 && p < 2.45 ? Math.round(Math.sin(((p - 1.7) / 0.75) * Math.PI) * 12) : 0;
      const cheer = p > 2.45;
      players = [
        [drvX, drvY, RED, RED_T, '#c88c5c', p < 2.2 ? step : 0, layJ, layJ > 2 || cheer],
        [lerp(292, 376, u), 166, RED, RED_T, '#a86e46', p < 2.2 ? -step : 0, 0, cheer],
        [lerp(286, 366, u), 236, RED, RED_T, '#d89c6c', p < 2.2 ? step : 0, 0, cheer],
        [lerp(222, 308, u), 204, RED, RED_T, '#e8b890', p < 2.2 ? -step : 0, 0, false],
        [lerp(312, 420, u), 204, BLU, BLU_T, '#8c5a38', p < 2.2 ? -step : 0, layJ > 3 ? 8 : 0, layJ > 3],
        [lerp(340, 386, u), 174, BLU, BLU_T, '#f0c8a0', p < 2.2 ? step : 0, 0, false],
        [lerp(328, 372, u), 232, BLU, BLU_T, '#d49a6a', p < 2.2 ? -step : 0, 0, false],
        [lerp(274, 332, u), 192, BLU, BLU_T, '#b87c52', p < 2.2 ? step : 0, 0, false],
      ];
      if (p < 1.9) {
        ball = { x: drvX + 6, y: drvY + 1, z: Math.abs(Math.sin(p * 13)) * 9 };
      } else if (p < 2.45) {
        const su = (p - 1.9) / 0.55;
        ball = { x: lerp(drvX + 6, RIM_R.x, su), y: lerp(drvY, RIM_R.y, su), z: 12 + Math.sin(su * Math.PI) * 20 };
      } else {
        const du = Math.min(1, (p - 2.45) / 0.95);
        swishAge = du * 0.6;
        ball = { x: RIM_R.x - 6 * du, y: RIM_R.y + 8 * du, z: Math.max(0, 10 * (1 - du)) };
      }
    }

    // Freeze twist: everyone freezes in place, arms down, ball drops dead onto the court!
    if (frozen) {
      if (show.freezeStart == null) show.freezeStart = t;
      const ft = Math.max(0, t - show.freezeStart);
      const dropZ = ft < 0.45 ? Math.abs(Math.cos(ft * 7)) * Math.max(0, 1 - ft / 0.45) * 10 : 0;
      ball = { x: ball.x + Math.min(8, ft * 12), y: ball.y + 4, z: dropZ };
      players = players.map(([x, y, j, tr, sk]) => [x, y, j, tr, sk, 0, 0, false]);
      swishAge = -1;
    }

    // Y-sort players so foreground hoopers overlap cleanly!
    players.sort((a, b) => a[1] - b[1]);
    for (const pl of players) drawHooper(g, pl[0], pl[1], pl[2], pl[3], pl[4], pl[5], pl[6], pl[7]);
    drawCourtBall(g, ball.x, ball.y, ball.z);
    if (swishAge >= 0) drawSwish(g, RIM_R.x, RIM_R.y, swishAge);

    // Popping pixel camera flashes in the cheering stands during live play!
    if (!frozen && Math.floor(t * 7) % 3 === 0) {
      const fIdx = Math.floor(t * 7);
      const fx = (6 + ((fIdx * 11) % 22)) * TILE + 6;
      const fy = (fIdx % 2 ? 4 : 20) * TILE + 4;
      rect(g, '#ffffff', fx, fy, 4, 4);
      rect(g, '#ffe48a', fx - 2, fy + 1, 8, 2);
      rect(g, '#ffe48a', fx + 1, fy - 2, 2, 8);
    }
  }

  function drawArenaTop(g, v, t, show) {
    if (!show) return;
    if (show.topT0 == null) show.topT0 = t;
    const e = Math.max(0, t - show.topT0);
    const f = Math.floor(t * 16);

    if (show.mode === 'lockdown_fx') {
      // Subtle crimson emergency wash + heavy ribbed steel shutters slamming down on the viewport edges!
      const pulse = 0.08 + 0.06 * Math.sin(t * 6);
      rect(g, `rgba(180,20,36,${pulse.toFixed(3)})`, v.ox, v.oy, v.w, v.h);
      if (show.shutters) {
        if (show.shutterT0 == null) show.shutterT0 = t;
        const se = Math.max(0, t - show.shutterT0);
        const u = Math.min(1, se / 0.45);
        const drop = Math.round(u * v.h);
        const sw = 22;
        const drawShutter = (sx) => {
          rect(g, '#343848', sx, v.oy, sw, drop);
          for (let sy = 4; sy < drop - 6; sy += 5) {
            rect(g, '#52586e', sx + 2, v.oy + sy, sw - 4, 2);
            rect(g, '#1c1e2a', sx + 2, v.oy + sy + 2, sw - 4, 1);
          }
          if (drop >= 8) {
            rect(g, '#e8b430', sx, v.oy + drop - 6, sw, 6);
            for (let hx = 0; hx < sw - 2; hx += 6) rect(g, '#181a24', sx + hx, v.oy + drop - 6, 3, 6);
          }
        };
        drawShutter(v.ox);
        drawShutter(v.ox + v.w - sw);
        if (u >= 0.95 && se < 0.72) {
          rect(g, '#fff8c8', v.ox + sw - 2, v.oy + drop - 4, 4, 2);
          rect(g, '#fff8c8', v.ox + v.w - sw - 2, v.oy + drop - 4, 4, 2);
        }
      }
      return;
    }

    if (show.mode === 'fate_hourglass' || show.mode === 'fate_arrive' || show.mode === 'fate_aura') {
      // Luminous golden sand motes drifting down from the real overhead hourglass scoreboard onto centre court!
      const sx0 = 16 * TILE + 8, sy0 = 11 * TILE + 4;
      for (let i = 0; i < 6; i++) {
        const mx = sx0 - 12 + ((i * 5 + Math.floor(t * 7)) % 24);
        const my = sy0 + ((Math.floor(t * 18) + i * 7) % 34);
        rect(g, (f + i) % 2 ? '#fff4b8' : '#f2c23e', mx, my, 2, 2);
      }
    }

    if (show.mode === 'fate_arrive') {
      const fx = 16 * TILE + 8, fy = 12 * TILE + 12;
      // Twin crackling golden-crimson pixel lightning bolts striking straight down from scoreboard to half court!
      if (e >= 0.55 && e < 1.35) {
        const shift = (f % 2) ? 3 : -3;
        const drawBolt = (x0, y0, x1, y1, col) => {
          const steps = 14;
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const bx = x0 + (x1 - x0) * u + Math.sin(u * Math.PI) * shift;
            const by = y0 + (y1 - y0) * u;
            rect(g, col, bx, by, 2, 3);
          }
        };
        drawBolt(fx - 12, fy - 42, fx - 5, fy, '#f2c23e');
        drawBolt(fx - 11, fy - 42, fx - 4, fy, '#fff8d4');
        drawBolt(fx + 12, fy - 40, fx + 5, fy, '#e83044');
        drawBolt(fx + 11, fy - 40, fx + 4, fy, '#f2c23e');
      }
      // Crisp brief lightning flash right as Rival Fate materializes at half court!
      if (e >= 0.68 && e < 0.92) {
        const a = Math.max(0, 0.55 * (1 - (e - 0.68) / 0.24));
        rect(g, `rgba(255,248,220,${a.toFixed(3)})`, v.ox, v.oy, v.w, v.h);
      }
    }

    if (show.mode === 'fate_aura') {
      const fx = 16 * TILE + 8, fy = 12 * TILE + 12;
      for (let i = 0; i < 4; i++) {
        const sx = fx - 10 + ((i * 7 + Math.floor(t * 9)) % 20);
        const sy = fy - 2 - ((Math.floor(t * 20) + i * 8) % 22);
        rect(g, i % 2 ? '#ffe48a' : '#e83044', sx, sy, 2, 2);
      }
    }
  }

  const decor = {
    set(o = {}) {
      if (o.arenaShow && opts.arenaShow && (o.arenaShow.mode === 'freeze' || o.arenaShow.mode === 'lockdown_fx')) {
        o = { ...o, arenaShow: { ...o.arenaShow, t0: opts.arenaShow.t0, freezeE: opts.arenaShow.freezeE ?? 4.8 } };
      }
      opts = { ...opts, ...o };
    },

    ground(g, v, t) {
      if (v.map === 'house' && opts.fridge) {
        const a = 0.18 + 0.12 * Math.sin(t * 2.2);
        g.fillStyle = `rgba(156,240,250,${a.toFixed(3)})`;
        g.fillRect(10 * TILE - 6, 2 * TILE - 4, TILE + 12, TILE + 12);
      }
      if (v.map === 'dream_coxbay') starSky(g, v, 4, t);
      if (v.map === 'dream_hopewell') {
        // the car drives itself along the seabed road, back and forth
        const span = 12 * TILE;
        const u = (t * 22) % (span * 2);
        const x = TILE + (u < span ? u : span * 2 - u);
        const y = 18 * TILE + 3;
        rect(g, '#3a6fd8', x, y + 3, 22, 7);
        rect(g, '#5a8ae0', x + 4, y, 13, 5);
        rect(g, '#cfe8ff', x + 6, y + 1, 4, 3);
        rect(g, '#cfe8ff', x + 11, y + 1, 4, 3);
        rect(g, '#1b2742', x + 3, y + 9, 4, 4);
        rect(g, '#1b2742', x + 15, y + 9, 4, 4);
        // the playlist: notes rising off the roof
        const n = Math.floor(t * 2) % 3;
        rect(g, '#f2c23e', x + 8 + n * 3, y - 4 - n * 2, 2, 2);
      }
      if (v.map === 'arena' && opts.ball) {
        const b = NEWYORK_DREAM.ball;
        const bob = Math.round(Math.abs(Math.sin(t * 1.5)));
        rect(g, '#1b1208', b.x * TILE + 4, b.y * TILE + 12, 8, 2);
        rect(g, '#d8743a', b.x * TILE + 4, b.y * TILE + 4 - bob, 8, 8);
        rect(g, '#6a3a1a', b.x * TILE + 7, b.y * TILE + 4 - bob, 1, 8);
        rect(g, '#6a3a1a', b.x * TILE + 4, b.y * TILE + 7 - bob, 8, 1);
      }
      if (v.map === 'arena' && opts.arenaShow) drawArenaLive(g, t, opts.arenaShow);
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
        // whales swim the sky; Fate, a dot on the horizon
        for (let k = 0; k < 3; k++) {
          const w = COXBAY_ROWS[0].length * TILE + 80;
          const x = ((t * (9 + k * 4) + k * 260) % w) - 60;
          whale(g, x, 10 + k * 18 + Math.sin(t * 0.7 + k) * 3, k === 1 ? 2 : 1, t + k);
        }
        rect(g, '#05060f', 40 * TILE + 7, 3 * TILE + 10, 2, 3);
      }
      if (v.map === 'dream_hopewell') {
        // the lighthouse (over the lantern post) and the sea hanging overhead
        const lx = HOPEWELL_LIGHT.x * TILE, ly = HOPEWELL_LIGHT.y * TILE;
        rect(g, '#f4f0e8', lx + 3, ly - 18, 10, 30);
        rect(g, '#c8483c', lx + 3, ly - 8, 10, 4);
        rect(g, '#f2c23e', lx + 4, ly - 22, 8, 4);
        rect(g, '#2f6fb8', v.ox, v.oy, v.w, 10);
        for (let i = 0; i < 8; i++) {
          const x = v.ox + ((i * 53 + t * 30) % v.w);
          rect(g, '#8cc8f0', x, v.oy + 10 + ((t * 60 + i * 17) % 40), 1, 3);
        }
      }
      if (v.map === 'dream_tangier') {
        // across the strait, the other shore: white houses where Spain should be
        const y = 15 * TILE + 4;
        for (let i = 0; i < 17; i++) {
          const h = 4 + Math.floor(hash(i, 5) * 6);
          rect(g, '#f4efe4', i * TILE + 2, y - h, 10, h);
          rect(g, '#2a6f9a', i * TILE + 5, y - h + 2, 2, 2);
        }
      }
    },

    top(g, v, t) {
      if (v.map === 'world' && opts.pass) {
        const x = opts.pass.x * TILE + 3, y = opts.pass.y * TILE + 5;
        rect(g, '#49302b', x, y + 1, 11, 6);
        rect(g, '#f6da96', x, y, 11, 6);
        rect(g, '#a04736', x, y, 11, 1);
        rect(g, '#614039', x + 2, y + 3, 4, 1);
        rect(g, '#b5814c', x + 8, y, 1, 6);
      }
      if (v.map === 'dream_amsterdam') {
        // the canals run overhead: an upside-down canal with bicycles on it
        rect(g, '#1d5a6a', v.ox, v.oy, v.w, 18);
        rect(g, '#6aa8b4', v.ox, v.oy + 17, v.w, 2);
        for (let i = 0; i < 4; i++) {
          const x = v.ox + ((i * 97 + t * (14 + i * 3)) % (v.w + 30)) - 15;
          const y = v.oy + 3;
          rect(g, '#1b2742', x, y, 4, 4); rect(g, '#1b2742', x + 10, y, 4, 4);
          rect(g, '#c8483c', x + 2, y + 4, 10, 1);
          rect(g, '#f4f0e8', x + 6, y + 5, 2, 5);
        }
      }
      if (v.map === 'arena' && opts.arenaShow) drawArenaTop(g, v, t, opts.arenaShow);
    },
  };
  return decor;
}
