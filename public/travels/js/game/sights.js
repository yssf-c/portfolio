// ═══════════════════════════════════════════════
// SIGHTS — the postgame's Great Sights at night (§11 "Optional night pages
// retain Québec aurora, Victoria orca and Sahara's diagonal stars in the
// saved image"). Drawn by the renderer on the world transform (L units) after
// the night exposure, inside the central 3:2 crop shared by the album and the
// live scene. HD: antialiased paths and painted gradients for the sky's own
// light (the subject of the picture, not a halo). Everything is seeded and
// deterministic, so the shutter never changes the picture. `time` is held at
// 0 under reduced motion by the caller.
// ═══════════════════════════════════════════════

const TAU = Math.PI * 2;
const hash = (i, k) => { let h = (i * 374761393 + k * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return (h >>> 0) / 4294967296; };

/** Québec: three curtains of aurora, green at the hem, violet towards the top. */
function aurora(ctx, ox, w, top, width, time) {
  const bands = [
    { y: 0.13, amp: 0.045, h: 0.2, a: 0.22, f: 9, ph: 0 },
    { y: 0.2, amp: 0.035, h: 0.15, a: 0.16, f: 13, ph: 1.7 },
    { y: 0.08, amp: 0.03, h: 0.12, a: 0.12, f: 7, ph: 3.1 },
  ];
  const step = Math.max(1.5, w / 140);
  for (const b of bands) {
    const hem = (x) => {
      const u = (x - ox) / w;
      return top + width * (b.y + b.amp * (Math.sin(u * b.f + time * 0.2 + b.ph) + 0.45 * Math.sin(u * b.f * 2.6 + b.ph)));
    };
    const H = width * b.h;
    // the curtain: vertical rays of varying height, filled as one shape
    ctx.beginPath();
    ctx.moveTo(ox, hem(ox));
    for (let x = ox; x <= ox + w + step; x += step) {
      const u = (x - ox) / w;
      const ray = H * (0.65 + 0.25 * Math.sin(u * 31 + b.ph) + 0.1 * Math.sin(u * 77 + time * 0.3));
      ctx.lineTo(x, hem(x) - ray);
    }
    for (let x = ox + w + step; x >= ox; x -= step) ctx.lineTo(x, hem(x));
    ctx.closePath();
    const yHem = top + width * b.y;
    const g = ctx.createLinearGradient(0, yHem - H, 0, yHem + width * b.amp);
    g.addColorStop(0, 'rgba(172,139,237,0)');
    g.addColorStop(0.45, `rgba(120,190,220,${(b.a * 0.45).toFixed(3)})`);
    g.addColorStop(0.85, `rgba(45,228,182,${b.a.toFixed(3)})`);
    g.addColorStop(1, `rgba(159,255,212,${(b.a * 1.2).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fill();
    // the bright hem: one soft line along the bottom edge
    ctx.strokeStyle = `rgba(170,255,220,${(b.a * 0.7).toFixed(3)})`;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let x = ox; x <= ox + w + step; x += step) (x === ox ? ctx.moveTo(x, hem(x)) : ctx.lineTo(x, hem(x)));
    ctx.stroke();
  }
}

/** Sahara: the Milky Way laid diagonally across the sky, stars of several sizes. */
function sahara(ctx, cx, top, width) {
  // the faint band itself
  ctx.save();
  ctx.translate(cx, top + width * 0.16);
  ctx.rotate(-0.34);
  const g = ctx.createLinearGradient(0, -width * 0.1, 0, width * 0.1);
  g.addColorStop(0, 'rgba(186,185,255,0)'); g.addColorStop(0.5, 'rgba(206,200,255,0.12)'); g.addColorStop(1, 'rgba(186,185,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-width * 0.62, -width * 0.1, width * 1.24, width * 0.2);
  ctx.restore();
  for (let i = 1; i <= 460; i++) {
    const u = (i * 0.618034) % 1;
    const y = top + width * (0.24 - 0.2 * u + 0.045 * (Math.sin(i * 5) + Math.cos(i * 13)));
    const x = cx + (u - 0.5) * width;
    const bright = i % 53 === 0, warm = i % 9 === 0;
    const r = bright ? 0.55 : 0.16 + 0.22 * hash(i, 3);
    ctx.fillStyle = bright ? 'rgba(255,247,223,1)' : warm ? 'rgba(255,244,207,0.9)' : `rgba(200,198,255,${(0.45 + 0.4 * hash(i, 5)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
}

/** Victoria: an orca surfacing, side on, heading left, with its wake. */
function orca(ctx, cx, cy, time) {
  const y = cy - 30 + Math.sin(time) * 0.8;
  // wake: broken pale horizontals behind and around it
  ctx.strokeStyle = 'rgba(221,250,255,0.7)'; ctx.lineWidth = 0.5; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const x = cx - 26 + i * 6.4, yy = y + 3 + (i % 3) * 0.8 + Math.sin(i * 3 + time) * 0.3;
    ctx.moveTo(x, yy); ctx.lineTo(x + 3.2 + (i % 2) * 1.4, yy);
  }
  ctx.stroke();
  // the back, out of the water
  ctx.fillStyle = '#0A1022';
  ctx.beginPath();
  ctx.moveTo(cx - 22, y + 2);
  ctx.bezierCurveTo(cx - 16, y - 8, cx + 8, y - 11, cx + 20, y - 3);
  ctx.quadraticCurveTo(cx + 23, y, cx + 21, y + 2);
  ctx.closePath(); ctx.fill();
  // the tall dorsal fin, leaning back
  ctx.beginPath();
  ctx.moveTo(cx - 6, y - 8.4);
  ctx.quadraticCurveTo(cx - 9, y - 18, cx - 11, y - 23);
  ctx.quadraticCurveTo(cx - 4, y - 16, cx + 2, y - 9.6);
  ctx.closePath(); ctx.fill();
  // grey saddle behind the fin, white eye patch near the head
  ctx.fillStyle = '#74879E';
  ctx.beginPath(); ctx.ellipse(cx - 13, y - 6, 5, 1.6, -0.25, 0, TAU); ctx.fill();
  ctx.fillStyle = '#FFFDF0';
  ctx.beginPath(); ctx.ellipse(cx + 12, y - 5.2, 3.4, 1.3, 0.2, 0, TAU); ctx.fill();
  // waterline: the sea closing over the lower body
  ctx.strokeStyle = 'rgba(142,211,237,0.85)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(cx - 24, y + 2.2); ctx.quadraticCurveTo(cx, y + 3.2, cx + 24, y + 2.2); ctx.stroke();
}

/**
 * The same three pictures as flat marks, for a context with no path API (a
 * capture stub or a minimal canvas): aurora columns, stars, the orca's wake
 * and back. Never used by the game's canvases.
 */
function flatMarks(ctx, preset, ox, w, cx, cy, top, width, time) {
  const dot = (x, y, c, dx = 1, dy = 1) => { ctx.fillStyle = c; ctx.fillRect(x, y, dx, dy); };
  if (preset === 'aurora_night') {
    for (let x = 0; x < w; x += 2) {
      const u = x / w, y = top + width * (0.13 + 0.045 * (Math.sin(u * 9 + time * 0.2) + 0.45 * Math.sin(u * 23)));
      const ray = width * (0.08 + 0.04 * Math.sin(u * 31));
      dot(ox + x, y - ray, 'rgba(45,228,182,0.3)', 2, ray);
    }
  } else if (preset === 'sahara_stars') {
    for (let i = 1; i <= 460; i++) {
      const u = (i * 0.618034) % 1;
      dot(cx + (u - 0.5) * width, top + width * (0.24 - 0.2 * u + 0.045 * (Math.sin(i * 5) + Math.cos(i * 13))), 'rgba(200,198,255,0.8)');
    }
  } else if (preset === 'orca_night') {
    const y = cy - 30;
    for (let i = 0; i < 9; i++) dot(cx - 26 + i * 6.4, y + 3 + (i % 3) * 0.8, 'rgba(221,250,255,0.7)', 3, 0.5);
    for (let i = -22; i <= 22; i += 2) dot(cx + i, y - 8 * Math.sqrt(1 - (i / 22) ** 2), '#0A1022', 2, 8 * Math.sqrt(1 - (i / 22) ** 2) + 2);
  }
}

// Draw inside the central 3:2 crop shared by the album and the live scene.
export function drawSight(ctx, preset, ox, oy, w, h, time) {
  const width = Math.min(w, h * 1.5);
  const cx = ox + w / 2, cy = oy + h / 2;
  const top = cy - width / 3;
  if (typeof ctx.beginPath !== 'function') { flatMarks(ctx, preset, ox, w, cx, cy, top, width, time); return; }
  ctx.save();
  if (preset === 'aurora_night') aurora(ctx, ox, w, top, width, time);
  else if (preset === 'sahara_stars') sahara(ctx, cx, top, width);
  else if (preset === 'orca_night') orca(ctx, cx, cy, time);
  ctx.restore();
}
