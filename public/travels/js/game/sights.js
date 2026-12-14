// Draw inside the central 3:2 crop shared by the album and the live scene.
// Dither is deterministic so the shutter never changes the pattern.
export function drawSight(ctx, preset, ox, oy, w, h, time) {
  const width = Math.min(w, h * 1.5);
  const cx = Math.round(ox + w / 2), cy = Math.round(oy + h / 2);
  const top = Math.round(cy - width / 3);
  const dot = (x, y, color, dx = 1, dy = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), dx, dy);
  };
  if (preset === 'aurora_night') {
    for (let x = 0; x < w; x += 2) {
      const u = x / w;
      const wave = Math.sin(u * 9 + time * .2) + .45 * Math.sin(u * 23);
      const y = top + width * (.15 + wave * .04);
      const ray = Math.round(width * (.08 + .04 * Math.sin(u * 31) + .018 * Math.cos(x * 7)));
      dot(ox + x, y - ray, '#ac8bed44', 2, ray);
      dot(ox + x, y - ray / 2, '#2de4b666', 2, Math.ceil(ray / 2));
      dot(ox + x, y, '#9fffd4bd', 2, 2);
      dot(ox + x, y + 5, '#58ebd052', 2, 3);
    }
  } else if (preset === 'sahara_stars') {
    for (let i = 1; i <= 460; i++) {
      const u = (i * .618034) % 1;
      const y = top + width * (.24 - .2 * u + .045 * (Math.sin(i * 5) + Math.cos(i * 13)));
      const x = cx + (u - .5) * width;
      dot(x, y, i % 9 ? '#bab9ff88' : '#fff4cf');
      if (i % 53 === 0) {
        dot(x - 2, y, '#ffe5b2', 5);
        dot(x, y - 2, '#fff7df', 1, 5);
      }
    }
  } else if (preset === 'orca_night') {
    const y = cy - 30 + Math.round(Math.sin(time) * 2);
    const ink = '#080e21';
    for (let i = 0; i < 7; i++) dot(cx - 29 + i * 7, y + 3 + i % 3, '#8ed3ed', 12, 1);
    for (let i = 0; i < 15; i++) dot(cx - 5 - Math.floor(i / 3), y - 21 + i, ink, 2 + Math.floor(i / 2));
    for (let i = -22; i <= 22; i++) {
      const depth = Math.round(10 * Math.sqrt(1 - (i / 22) ** 2));
      dot(cx + i, y - depth, ink, 1, depth + 2);
    }
    dot(cx + 9, y - 6, '#fffdf0', 7, 3);
    dot(cx + 11, y - 7, '#fffdf0', 5);
    dot(cx - 14, y - 8, '#74879e', 5, 2);
    dot(cx + 4, y, '#e1f4ff', 15, 2);
    for (let i = 0; i < 11; i++) dot(cx - 24 + i * 5, y + 2 + Math.sin(i * 3 + time), '#ddfaff', 3);
  }
}
