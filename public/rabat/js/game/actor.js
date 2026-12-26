// Anyone who isn't you: walks paths, holds poses, looks at people, talks.
import * as THREE from 'three';
import { person } from '../chars/cast.js';
import { clamp, damp, dampAngle, wrapAngle } from '../core/math.js';

export class Actor {
  constructor(game, name, at, { ry = 0, pose = null, data = {}, solid = true, look = null } = {}) {
    this.g = game; this.name = name; const p = person(name); this.body = p.body; this.anim = p.anim; this.root = p.root; this.pos = this.root.position; this.pos.set(at[0], at[1] ?? 0, at[2]); this.heading = ry; this.speed = 0; this.vel = new THREE.Vector3(); this.path = null; this.lookY = 1.5 * this.body.scale; this.snapY = at.length > 2 ? 1 : 0; this.lookAt = look; this.near = 5; this.auto = true; this.root.rotation.y = ry; if (pose) this.anim.pose(pose, data); this.fixed = false; this.pillar = solid ? game.phys.pillar(at[0], at[2], 0.3, at[1] ?? 0, 1.7) : null; this.anim.over && (this.anim.overW = 1);
  }
  pose(n, d, s) { this.anim.pose(n, d, s); return this; }
  face(t, snap = false) { const p = t.pos || t.position || t; const x = p.x ?? p[0], z = p.z ?? p[2]; this.wantYaw = Math.atan2(x - this.pos.x, z - this.pos.z); if (snap) this.heading = this.wantYaw; return this; }
  at(x, y, z, ry) { this.pos.set(x, y, z); if (ry !== undefined) { this.heading = ry; this.wantYaw = undefined; } if (this.pillar) { this.pillar.x = x; this.pillar.z = z; this.pillar.y = y; } this.path = null; this.speed = 0; return this; }
  /** Walk through points [[x,z],…]; resolves on arrival. */
  walk(pts, speed = 1.7) { pts = Array.isArray(pts[0]) ? pts : [pts]; this.anim.pose(null); this.path = pts.map((p) => [p[0], p.length > 2 ? p[2] : p[1]]); this.pace = speed; return new Promise((ok) => { this.arrived = ok; }); }
  follow(target, dist = 2.4, speed = 5.4) { this.tail = target ? { target, dist, speed } : null; return this; }
  get root3() { return this.root; }
  update(dt) {
    const g = this.g; let want = 0; let tx, tz; if (this.path?.length) { [tx, tz] = this.path[0]; const d = Math.hypot(tx - this.pos.x, tz - this.pos.z); if (d < 0.16 + this.speed * 0.04) { this.path.shift(); if (!this.path.length) { this.path = null; const f = this.arrived; this.arrived = null; f?.(); } } else want = Math.min(this.pace, 0.5 + d * 3.2); }
    else if (this.tail) { const t = this.tail.target.pos; const d = Math.hypot(t.x - this.pos.x, t.z - this.pos.z); if (d > 24 && this.tail.warp !== false && !g.onView(this.pos)) { const h = this.tail.target.heading; this.pos.set(t.x - Math.sin(h) * 5, t.y, t.z - Math.cos(h) * 5); } if (d > this.tail.dist) { tx = t.x; tz = t.z; want = clamp((d - this.tail.dist) * 2.4 + 0.6, 0, this.tail.speed + Math.max(0, d - 6) * 0.4); } }
    const was = this.speed; this.speed = damp(this.speed, want, want > this.speed ? 6 : 10, dt); if (this.speed < 0.03) this.speed = 0; let turn = 0; if (tx !== undefined && want > 0) { const y = Math.atan2(tx - this.pos.x, tz - this.pos.z); turn = wrapAngle(y - this.heading); this.heading = dampAngle(this.heading, y, 9, dt); this.wantYaw = undefined; } else if (this.wantYaw !== undefined) { this.heading = dampAngle(this.heading, this.wantYaw, 6, dt); }
    if (this.speed) { this.pos.x += Math.sin(this.heading) * this.speed * dt; this.pos.z += Math.cos(this.heading) * this.speed * dt; if (this.tail && !this.path) { g.phys.resolve(this.pos, 0.25, 1.5); } if (!this.fixed) { const q = g.phys.ground(this.pos.x, this.pos.y, this.pos.z); if (q.y > -1e8) this.pos.y = damp(this.pos.y, q.y, 18, dt); } if (this.pillar) { this.pillar.x = this.pos.x; this.pillar.z = this.pos.z; this.pillar.y = this.pos.y; } }
    this.vel.set(Math.sin(this.heading) * this.speed, 0, Math.cos(this.heading) * this.speed); this.root.rotation.y = this.heading; const L = this.lookAt; const hero = g.player; let look = null; if (L === false) look = null; else if (L) look = g.cam._pt(L, (this._l ||= new THREE.Vector3())); else if (this.auto && hero && hero.pos.distanceToSquared(this.pos) < this.near * this.near) { look = (this._l ||= new THREE.Vector3()).copy(hero.pos); look.y = hero.visY + 1.45; } this.anim.look = look;
    if (this.root.visible) { const far = this.pos.distanceToSquared(g.cam.cam.position); this.skip = (this.skip || 0) + dt; if (far < 900 || this.skip > (far < 4900 ? 0.04 : 0.12)) { this.anim.update(this.skip, { speed: this.speed, turn: turn * 3, accel: (this.speed - was) / Math.max(dt, 1e-3) }); this.skip = 0; } }
  }
  talk(k) { this.anim.talk = k; if (this.body.expr) this.body.expr.talk = k; }
  mood(m = {}) { if (this.body.expr) Object.assign(this.body.expr, { smile: 0.35, brow: 0, frown: 0, shut: 0 }, m); return this; }
  hide(h = true) { this.root.visible = !h; if (this.pillar) this.pillar.off = h; return this; }
  remove() { this.root.removeFromParent(); if (this.pillar) this.pillar.off = true; this.gone = true; const a = this.g.actors; const i = a.indexOf(this); if (i >= 0) a.splice(i, 1); }
}
