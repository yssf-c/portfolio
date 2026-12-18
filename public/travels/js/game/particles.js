// ═══════════════════════════════════════════════
// PARTICLES — dust puffs, grass leaves, sparkles,
// fireflies, water twinkles, whale spouts, plus
// biome weather (snow, petals, mist, embers, sand)
// and feedback bursts (hearts, splash, confetti).
// All coordinates are world pixels.
// ═══════════════════════════════════════════════

const MAX = 400;

const SNOW_COLORS = ['#ffffff', '#ffffff', '#dff4ff', '#bfe6fa'];
const PETAL_COLORS = ['#f7a8c8', '#f48cb4', '#ffd0e0', '#f6d36a'];
const MIST_COLORS = ['rgba(240,252,255,0.85)', 'rgba(200,240,250,0.75)'];
const SAND_COLORS = ['#f0d08a', '#e6bc6a', '#f8e2a8'];
const SMOKE_COLORS = ['rgba(214,214,220,0.7)', 'rgba(190,192,200,0.65)', 'rgba(232,232,236,0.6)'];
const HEART_COLORS = ['#f05a8c', '#ff7aa8', '#e8406c'];
const DROP_COLORS = ['#ffffff', '#bfe8fa', '#6ac4ec', '#3a96d8'];
const CONFETTI_COLORS = ['#f05a5a', '#f2c23e', '#5ad06a', '#4cb4f0', '#c07af0', '#ff9a3c', '#ffffff'];

// Pixel masks (row strings) for shaped particles
const HEART_BIG = ['.X.X.', 'XXXXX', '.XXX.', '..X..'];
const HEART_SMALL = ['X.X', 'XXX', '.X.'];

const pick = (arr) => arr[(Math.random() * arr.length) | 0];
// Drifting kinds that reduced motion leaves out
const DRIFT = { dust: 1, leaf: 1, firefly: 1, snow: 1, petal: 1, mist: 1, ember: 1, sand: 1, confetti: 1 };

/**
 * A fixed pool of MAX particle records: spawning reuses a dead one (or the
 * oldest when all are alive), dying swaps the last live one into its slot.
 * Nothing is allocated once the pool is warm.
 */
export function createPool(max = MAX) {
  const pool = [];
  let n = 0;
  let oldest = 0; // when full, overwrite round-robin (roughly the oldest)
  return {
    get count() { return n; },
    get items() { return pool; },
    spawn() {
      let p;
      if (n < max) {
        p = pool[n];
        if (!p) { p = { type: '', x: 0, y: 0, vx: 0, vy: 0, g: 0, size: 1, age: 0, life: 1, drag: 0, sway: 0, swayF: 0, phase: 0, color: '' }; pool[n] = p; }
        n++;
      } else {
        p = pool[oldest];
        oldest = (oldest + 1) % max;
      }
      p.vx = 0; p.vy = 0; p.g = 0; p.size = 1; p.age = 0; p.drag = 0; p.sway = 0; p.swayF = 0; p.phase = 0;
      return p;
    },
    kill(i) {
      const last = --n;
      if (i !== last) { const t = pool[i]; pool[i] = pool[last]; pool[last] = t; }
    },
  };
}

export function createParticles() {
  const motion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const pool = createPool(MAX);
  const list = pool.items;

  /** Fill a pooled particle from the fields given (a short-lived literal per spawn call, not per frame). */
  function add(o) {
    if (motion?.matches && DRIFT[o.type]) return;
    const p = pool.spawn();
    p.type = o.type; p.x = o.x; p.y = o.y; p.life = o.life; p.color = o.color;
    if (o.vx !== undefined) p.vx = o.vx;
    if (o.vy !== undefined) p.vy = o.vy;
    if (o.g !== undefined) p.g = o.g;
    if (o.size !== undefined) p.size = o.size;
    if (o.drag !== undefined) p.drag = o.drag;
    if (o.sway !== undefined) p.sway = o.sway;
    if (o.swayF !== undefined) p.swayF = o.swayF;
    if (o.phase !== undefined) p.phase = o.phase;
  }

  function drawMask(ctx, mask, x, y) {
    for (let r = 0; r < mask.length; r++) {
      const row = mask[r];
      let run = -1;
      for (let c = 0; c <= row.length; c++) {
        const on = c < row.length && row.charCodeAt(c) === 88; // 'X'
        if (on && run < 0) run = c;
        else if (!on && run >= 0) { ctx.fillRect(x + run, y + r, c - run, 1); run = -1; }
      }
    }
  }

  return {
    get count() { return pool.count; },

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

    // ── Biome weather ──

    // Swiss Alps: slow white / ice-blue flakes swaying side to side
    snowflake(x, y) {
      add({
        type: 'snow', x, y, vx: (Math.random() - 0.5) * 4, vy: 7 + Math.random() * 7,
        life: 3 + Math.random() * 2, color: pick(SNOW_COLORS), size: Math.random() < 0.3 ? 2 : 1,
        sway: 6 + Math.random() * 6, swayF: 1.2 + Math.random() * 1.2, phase: Math.random() * 6.28,
      });
    },

    // Meadows & tulip fields: tumbling pink / gold petals
    petal(x, y, colors = PETAL_COLORS) {
      add({
        type: 'petal', x, y, vx: 6 + Math.random() * 8, vy: 5 + Math.random() * 6,
        life: 2.5 + Math.random() * 1.5, color: pick(colors), size: 2,
        sway: 8 + Math.random() * 6, swayF: 1.6 + Math.random(), phase: Math.random() * 6.28,
      });
    },

    // Waterfall spray: cool puffs rising and spreading out
    mist(x, y) {
      for (let i = 0; i < 2; i++) {
        add({
          type: 'mist', x: x + (Math.random() - 0.5) * 10, y: y - Math.random() * 3,
          vx: (Math.random() - 0.5) * 16, vy: -8 - Math.random() * 10, drag: 1.2,
          life: 1 + Math.random() * 0.6, color: pick(MIST_COLORS), size: 2,
        });
      }
    },

    // Mint-tea steam (the Tangier Kasbah, Chapter 4): soft white puffs that
    // rise and drift sideways (drift −1 left, +1 right) — down the right lane
    steam(x, y, drift = 0) {
      add({
        type: 'mist', x: x + (Math.random() - 0.5) * 4, y, vx: drift * (14 + Math.random() * 10), vy: -6 - Math.random() * 6, drag: 0.4,
        life: 1.6 + Math.random() * 0.8, color: pick(['rgba(255,255,255,0.75)', 'rgba(236,248,240,0.7)', 'rgba(220,240,228,0.6)']), size: 2,
      });
    },

    // Chimney smoke (js/game/ambience/life.js): slow grey puffs leaning with the wind
    smoke(x, y, drift = 0.25) {
      add({
        type: 'mist', x: x + (Math.random() - 0.5) * 2, y, vx: drift * (6 + Math.random() * 6), vy: -5 - Math.random() * 4, drag: 0.15,
        life: 2.4 + Math.random() * 1.2, color: SMOKE_COLORS[(Math.random() * SMOKE_COLORS.length) | 0], size: 2,
        sway: 2, swayF: 1.5 + Math.random(), phase: Math.random() * 6.28,
      });
    },

    // Bonfire: warm sparks rising and flickering
    ember(x, y) {
      add({
        type: 'ember', x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 6,
        vy: -18 - Math.random() * 16, g: 6, life: 0.8 + Math.random() * 0.7, color: '#ffe48a', size: 1,
        sway: 10, swayF: 5 + Math.random() * 4, phase: Math.random() * 6.28,
      });
    },

    // Desert: faint warm motes riding the wind east
    sandMote(x, y) {
      add({
        type: 'sand', x, y, vx: 12 + Math.random() * 10, vy: (Math.random() - 0.5) * 2,
        life: 2.5 + Math.random() * 1.5, color: pick(SAND_COLORS), size: 1,
        sway: 3, swayF: 2 + Math.random() * 2, phase: Math.random() * 6.28,
      });
    },

    // ── Feedback bursts ──

    // Snacks & befriending: a few little hearts float up
    hearts(x, y) {
      const n = 4 + ((Math.random() * 2) | 0);
      for (let i = 0; i < n; i++) {
        add({
          type: 'heart', x: x + (i - (n - 1) / 2) * 4 + (Math.random() - 0.5) * 3, y: y - Math.random() * 4,
          vx: (Math.random() - 0.5) * 6, vy: -16 - Math.random() * 10, drag: 0.6,
          life: 1 + Math.random() * 0.4, color: HEART_COLORS[i % HEART_COLORS.length], size: i % 2 ? 1 : 2,
          sway: 6, swayF: 4 + Math.random() * 2, phase: Math.random() * 6.28,
        });
      }
    },

    // Water plunge: droplets arcing up and falling back
    splash(x, y) {
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const sp = 35 + Math.random() * 45;
        add({
          type: 'drop', x: x + (Math.random() - 0.5) * 6, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          g: 180, life: 0.55 + Math.random() * 0.3, color: DROP_COLORS[i % DROP_COLORS.length], size: i % 3 ? 1 : 2,
        });
      }
    },

    // Quest complete & milestones: colourful fluttering confetti
    confetti(x, y) {
      for (let i = 0; i < 36; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
        const sp = 50 + Math.random() * 70;
        add({
          type: 'confetti', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 70, drag: 1.6,
          life: 1.4 + Math.random() * 0.6, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length], size: 2,
          sway: 10, swayF: 5 + Math.random() * 3, phase: Math.random() * 6.28,
        });
      }
    },

    update(dt) {
      for (let i = pool.count - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) { pool.kill(i); continue; }
        if (p.type === 'firefly') {
          p.vx += (Math.random() - 0.5) * 20 * dt;
          p.vy += (Math.random() - 0.5) * 20 * dt;
        }
        p.vy += p.g * dt;
        if (p.drag) {
          const k = Math.max(0, 1 - p.drag * dt);
          p.vx *= k;
          p.vy *= k;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.sway) p.x += Math.sin(p.age * p.swayF + p.phase) * p.sway * dt;
      }
    },

    // Draw in world space (ctx already transformed)
    draw(ctx, view) {
      const n = pool.count;
      for (let i = 0; i < n; i++) {
        const p = list[i];
        if (p.x < view.x - 8 || p.y < view.y - 8 || p.x > view.x + view.w + 8 || p.y > view.y + view.h + 8) continue;
        const t = p.age / p.life;
        const type = p.type;
        let alpha = 1 - t;
        if (type === 'firefly') alpha = (0.5 + 0.5 * Math.sin(p.age * 5 + p.phase)) * Math.min(1, (p.life - p.age));
        else if (type === 'twinkle') alpha = Math.sin(t * Math.PI);
        else if (type === 'snow' || type === 'petal') alpha = Math.min(1, t * 6, (1 - t) * 3);
        else if (type === 'mist') alpha = Math.sin(t * Math.PI) * 0.55;
        else if (type === 'sand') alpha = Math.sin(t * Math.PI) * 0.5;
        else if (type === 'heart') alpha = Math.min(1, (1 - t) * 2.5);
        else if (type === 'confetti') alpha = Math.min(1, (1 - t) * 3);
        else if (type === 'ember') alpha = (1 - t) * (0.75 + 0.25 * Math.sin(p.age * 30 + p.phase));
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle = p.color;
        const s = p.size;
        const x = Math.round(p.x), y = Math.round(p.y);
        if (type === 'star' || type === 'twinkle' || type === 'spark') {
          ctx.fillRect(x, y - s, 1, s * 2 + 1);
          ctx.fillRect(x - s, y, s * 2 + 1, 1);
        } else if (type === 'snow') {
          if (s > 1) { ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x - 1, y, 3, 1); } // tiny crystal
          else ctx.fillRect(x, y, 1, 1);
        } else if (type === 'petal' || type === 'confetti') {
          // tumbling: flips between a flat and an upright sliver
          const flip = Math.sin(p.age * p.swayF * 1.7 + p.phase);
          if (flip > 0.35) ctx.fillRect(x, y, 2, 1);
          else if (flip < -0.35) ctx.fillRect(x, y, 1, 2);
          else ctx.fillRect(x, y, 1, 1);
        } else if (type === 'mist') {
          // rounded puff that swells as it rises: 2×2 → 5×5
          const w = 2 + Math.floor(t * 4), h = w >> 1;
          if (w <= 2) ctx.fillRect(x - 1, y - 1, 2, 2);
          else { ctx.fillRect(x - h, y - h + 1, w, w - 2); ctx.fillRect(x - h + 1, y - h, w - 2, w); }
        } else if (type === 'ember') {
          // white-hot → gold → orange → deep red as it cools
          ctx.fillStyle = t < 0.25 ? '#fff4c0' : t < 0.5 ? '#ffd050' : t < 0.75 ? '#ff9a30' : '#e0502a';
          const a = ctx.globalAlpha;
          ctx.globalAlpha = a * 0.3;
          ctx.fillRect(x - 1, y - 1, 3, 3);
          ctx.globalAlpha = a;
          ctx.fillRect(x, y, 1, 1);
        } else if (type === 'heart') {
          if (s > 1) drawMask(ctx, HEART_BIG, x - 2, y - 2);
          else drawMask(ctx, HEART_SMALL, x - 1, y - 1);
        } else {
          ctx.fillRect(x, y, s, s);
        }
        if (type === 'firefly') {
          ctx.globalAlpha *= 0.25;
          ctx.fillRect(x - 1, y - 1, 3, 3);
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}
