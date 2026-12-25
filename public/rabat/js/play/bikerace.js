// Somebody on a bicycle who has done this every day of their life.
import { marker } from './course.js';
import { K } from '../levels/kit.js';
import { clamp, damp, spline, wrapAngle } from '../core/math.js';

/** Puts an actor on a bicycle and sends them along a line. */
export class Rider {
  constructor(s, who, pts, { c = '#e2742a', speed = 10.5, loop = false } = {}) { this.s = s; this.g = s.g; this.who = who; this.bike = K.bike(s.st, [who.pos.x, who.pos.y, who.pos.z], who.heading, c, false); who.fixed = true; if (who.pillar) who.pillar.off = true; this.speed = speed; this.v = 0; this.loop = loop; this.ph = 0; this.lean = 0; this.d = 0; this.h = who.heading; this.set(pts); this.on = false; this.k = 1; this.tk = s.st.tick((dt) => this.step(dt)); }
  set(pts) { const P = []; const N = pts.length * 14; for (let i = 0; i <= N; i++) P.push(spline(pts.map((p) => [p[0], 0, p[1]]), i / N, false)); const T = [[P[0][0], P[0][2], 0]]; let L = 0; for (let i = 1; i < P.length; i++) { L += Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]); T.push([P[i][0], P[i][2], L]); } this.T = T; this.len = L; this.d = 0; }
  at(d) { const T = this.T; if (this.loop) d = ((d % this.len) + this.len) % this.len; d = clamp(d, 0, this.len); let i = 1; while (i < T.length - 1 && T[i][2] < d) i++; const a = T[i - 1], b = T[i], k = (d - a[2]) / Math.max(1e-4, b[2] - a[2]); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
  /** How far along the line is somebody standing at p. */
  near(p) { let b = 1e9, d = 0; for (const t of this.T) { const q = (t[0] - p.x) ** 2 + (t[1] - p.z) ** 2; if (q < b) { b = q; d = t[2]; } } return d; }
  step(dt) { const w = this.who; this.v = damp(this.v, this.on ? this.speed * this.k : 0, this.on ? 1.6 : 3, dt); this.d += this.v * dt; if (!this.loop && this.d >= this.len) { this.on = false; this.v = Math.min(this.v, 1); this.d = this.len; } const [x, z] = this.at(this.d), n = this.at(this.d + 1.6); const y = this.g.phys.ground(x, w.pos.y + 0.6, z).y; if (this.v > 0.05) { const h = Math.atan2(n[0] - x, n[1] - z); const dh = wrapAngle(h - this.h); this.h += dh * Math.min(1, dt * 7); this.lean = damp(this.lean, clamp((dh * this.v) * 0.35, -0.5, 0.5), 6, dt); } else this.lean = damp(this.lean, 0, 4, dt); w.pos.x = x; w.pos.z = z; w.pos.y = damp(w.pos.y, y, 20, dt); w.heading = w.wantYaw = this.h; this.ph += dt * clamp(this.v * 0.95, 0, 11); w.anim.pose('bike', { ph: this.ph, lean: this.lean }, 14); w.root.rotation.set(0, this.h, -this.lean, 'YXZ'); const b = this.bike.root; b.position.copy(w.pos); b.rotation.set(0, this.h, -this.lean, 'YXZ'); this.bike.update(dt, { v: this.v, st: this.lean, ph: this.ph }); }
  off() { const T = this.s.st.ticks, i = T.indexOf(this.tk); if (i >= 0) T.splice(i, 1); const w = this.who; w.pose(null); w.fixed = false; w.root.rotation.set(0, this.h, 0); if (w.pillar) { w.pillar.off = false; w.at(w.pos.x, w.pos.y, w.pos.z); } const b = this.bike.root; b.rotation.set(0, this.h, 0.12, 'YXZ'); b.position.x += Math.cos(this.h) * 0.7; b.position.z -= Math.sin(this.h) * 0.7; }
}

/** First over the line. The gates are the corners of the route. */
export async function bikeRace(s, foe, { start, heading, bike, pts, line = null, speed = 10.6, label = 'Race', sub = '', lines = [], r = 4.2, c } = {}) {
  const g = s.g, me = s.me; const mk = marker(s); const R = new Rider(s, foe, [start[1], ...(line || pts)], { speed, c }); let tries = 0;
  try {
    for (;;) {
      await g.fadeTo(1, 0.25); if (me.mode !== 'bike') me.mount(bike); me.place(start[0][0], null, start[0][1], heading); me.bk.v = 0; R.d = 0; R.v = 0; R.h = heading; R.on = false; g.cam.follow(0); g.cam.behind(heading); let i = 0; const put = () => { const p = pts[i]; const y = g.phys.ground(p[0], me.pos.y + 2, p[1], 0, 40).y; mk.put(p[0], y, p[1], r); s.goal(label, [p[0], y + 1, p[1]], sub); }; put(); g.control(false); g.playing = false; await g.fadeTo(0, 0.25); g.audio.intensity(1.7); for (const k of ['3', '2', '1']) { g.ui.call(k, '#f4f1ea'); g.audio.sfx('tick'); await s.wait(0.55); } g.ui.call('Go', '#f6c700'); g.audio.sfx('bell'); g.control(true); R.on = true; g._run = true; let bt = 5, bi = 0;
      const won = await s.until((dt) => { mk.update(); const mine = R.near(me.pos); R.k = clamp(1 + (mine - R.d) * 0.012 - tries * 0.05, 0.74, 1.2); bt -= dt; if (bt < 0 && bi < lines.length) { bt = 8; g.audio.sfx('bell', { p: foe.pos }); s.bark(lines[bi++]).catch(() => {}); } g.ui.count(mine > R.d ? 'First' : 'Second'); const p = pts[i]; if (Math.hypot(me.pos.x - p[0], me.pos.z - p[1]) < r + 0.8) { i++; g.audio.sfx('good', { v: 0.6 }); if (i >= pts.length) return 'me'; put(); } return R.d >= R.len - 0.5 ? 'foe' : false; });
      g._run = false; g.ui.count(null); g.audio.intensity(1); s.goal(null); if (won === 'me') { g.ui.call('First', '#f6c700'); g.audio.sfx('cheer'); g.fx.confetti({ x: me.pos.x, y: me.pos.y + 1.8, z: me.pos.z }, 50); await s.wait(1); return { won: true, tries, R }; } tries++; g.ui.call('Second', '#f4f1ea'); g.audio.sfx('miss'); await s.wait(0.9); if (tries >= 2) { const q = await s.choice(null, ['Again', 'Concede with dignity']); if (q) return { won: false, tries, R }; }
    }
  } finally { mk.off(); g.ui.count(null); g._run = false; }
}
