// ═══════════════════════════════════════════════
// PARTICLES — dust puffs, grass leaves, sparkles,
// fireflies, water twinkles, whale spouts.
// All coordinates are world pixels.
// ═══════════════════════════════════════════════

const MAX = 400;

export function createParticles() {
  const list = [];

  function add(p) {
    if (list.length >= MAX) list.shift();
    list.push({ vx: 0, vy: 0, g: 0, size: 1, age: 0, ...p });
  }

  return {
    get count() { return list.length; },

    dust(x, y) {
      for (let i = 0; i < 3; i++) {
        add({ type: 'dust', x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 18, vy: -8 - Math.random() * 10, life: 0.35, color: 'rgba(240,232,210,0.8)', size: 2 });
      }
    },

    leaves(x, y) {
      for (let i = 0; i < 5; i++) {
        add({ type: 'leaf', x: x + (Math.random() - 0.5) * 10, y: y - 2, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 25, g: 120, life: 0.5, color: i % 2 ? '#3a8a2c' : '#84d060', size: 2 });
      }
    },

    sparkle(x, y, color) {
      add({ type: 'spark', x: x + (Math.random() - 0.5) * 12, y: y - Math.random() * 8, vy: -14, life: 0.8, color, size: 1 });
    },

    burst(x, y, color) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const sp = 40 + Math.random() * 50;
        add({ type: 'star', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, g: 60, life: 0.9, color: i % 3 ? color : '#ffffff', size: 2 });
      }
    },

    spout(x, y) {
      for (let i = 0; i < 8; i++) {
        add({ type: 'spout', x: x + (Math.random() - 0.5) * 3, y, vx: (Math.random() - 0.5) * 14, vy: -40 - Math.random() * 20, g: 70, life: 0.8, color: 'rgba(230,248,255,0.9)', size: 2 });
      }
    },

    firefly(x, y) {
      add({ type: 'firefly', x, y, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 6, life: 3 + Math.random() * 2, color: '#f8f08a', size: 1, phase: Math.random() * 6 });
    },

    twinkle(x, y) {
      add({ type: 'twinkle', x, y, life: 0.7, color: '#ffffff', size: 1 });
    },

    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) { list.splice(i, 1); continue; }
        if (p.type === 'firefly') {
          p.vx += (Math.random() - 0.5) * 20 * dt;
          p.vy += (Math.random() - 0.5) * 20 * dt;
        }
        p.vy += p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },

    // Draw in world space (ctx already transformed)
    draw(ctx, view) {
      for (const p of list) {
        if (p.x < view.x - 8 || p.y < view.y - 8 || p.x > view.x + view.w + 8 || p.y > view.y + view.h + 8) continue;
        const t = p.age / p.life;
        let alpha = 1 - t;
        if (p.type === 'firefly') alpha = (0.5 + 0.5 * Math.sin(p.age * 5 + p.phase)) * Math.min(1, (p.life - p.age));
        if (p.type === 'twinkle') alpha = Math.sin(t * Math.PI);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle = p.color;
        const s = p.size;
        if (p.type === 'star' || p.type === 'twinkle' || p.type === 'spark') {
          const x = Math.round(p.x), y = Math.round(p.y);
          ctx.fillRect(x, y - s, 1, s * 2 + 1);
          ctx.fillRect(x - s, y, s * 2 + 1, 1);
        } else {
          ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
        }
        if (p.type === 'firefly') {
          ctx.globalAlpha *= 0.25;
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}
