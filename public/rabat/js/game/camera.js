// The camera operator: follows, frames conversations, runs cinematic rails and
// the viewfinder, and always eases between those instead of cutting by accident.
import * as THREE from 'three';
import { clamp, lerp, damp, dampAngle, wrapAngle, ease, smooth, noise2 } from '../core/math.js';

const v = () => new THREE.Vector3(); const V = (p) => (p.isVector3 ? p : p.position ? p.position : new THREE.Vector3(...p));
export class Cam {
  constructor(game) { this.g = game; this.cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.12, 6000); this.yaw = 0; this.pitch = 0.16; this.dist = 4.4; this.fov = 50; this.baseFov = 50; this.focus = v(); this.pos = v(); this.look = v(); this.idle = 9; this.d = 4.4; this.trauma = 0; this.mode = 'follow'; this.blend = 1; this.bp = v(); this.bl = v(); this.bf = 50; this.side = 0.38; this.t = 0; this.aimW = 0; this.zoom = 1; this.lift = 1.5; this.fk = 0; this.roll = 0; this.lead = v(); this.preset = {}; }
  resize() { this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }
  shake(k) { this.trauma = Math.min(1, this.trauma + k * (this.g.settings?.shake ?? 1)); }
  kick(k) { this.fk = Math.max(this.fk, k); }
  /** Point the follow camera (behind the player by default). */
  behind(yaw = this.g.player.heading, pitch = 0.16) { this.yaw = yaw; this.pitch = pitch; this.focus.copy(this.g.player.pos); this.focus.y += this.lift; this.idle = 9; this.d = this.preset.dist ?? this.dist; }
  _from() { this.bp.copy(this.cam.position); this.bl.copy(this.look); this.bf = this.cam.fov; }
  /** Release to gameplay over `t` seconds (0 = cut). */
  follow(t = 0.9) { if (this.mode === 'follow') return; this._from(); this.mode = 'follow'; this.blend = t ? 0 : 1; this.bt = t || 1; const f = this.fv || v().subVectors(this.look, this.cam.position); if (t > 0) { this.yaw = Math.atan2(f.x, f.z); this.pitch = clamp(-Math.atan2(f.y, Math.hypot(f.x, f.z)), -0.3, 0.7); this.focus.copy(this.g.player.pos); this.focus.y += this.lift; } }
  /**
   * A cinematic move. a/b: {p:[x,y,z], l:[x,y,z]|object, f:fov}. Holds the last frame.
   * `cut` false eases in from wherever the camera is.
   */
  shot(a, b = null, dur = 4, { e = 'sine', cut = true, sway = 0.6, path = null } = {}) { const n = (s) => ({ p: V(s.p).clone(), l: s.l.isVector3 || Array.isArray(s.l) ? V(s.l).clone() : s.l, f: s.f ?? 42 }); this.s = { a: n(a), b: b ? n({ f: a.f, l: a.l, ...b }) : null, t: 0, dur, e: ease[e], sway, path }; if (this.s.b === null) this.s.b = this.s.a; if (!cut && this.mode !== 'shot') { this._from(); this.blend = 0; this.bt = 1.1; } else if (!cut) { this._from(); this.blend = 0; this.bt = 1.4; } else this.blend = 1; this.mode = 'shot'; if (cut) this.g.onCut?.(); }
  _pt(l, out) { if (l.isVector3) return out.copy(l); const o = l.root || l; o.getWorldPosition ? o.getWorldPosition(out) : out.copy(o.pos || o); out.y += l.lookY ?? 1.35 * (l.scaleY ?? 1); return out; }
  /** Over-the-shoulder two-shot for a conversation. */
  talk(a, b, { side = 1, cut = false, wide = 0, f = 34 } = {}) { const p = this._pt(a, v()), q = this._pt(b, v()); const d = v().subVectors(q, p); d.y = 0; const L = Math.max(0.6, d.length()); d.normalize(); const s = v().set(d.z, 0, -d.x).multiplyScalar(side); const back = 1.5 + wide; const cp = p.clone().addScaledVector(d, -back).addScaledVector(s, 0.85 + wide * 0.5); cp.y += 0.26 + wide * 0.2; const m = q.clone().addScaledVector(d, -L * 0.12); m.y -= 0.06; const o = p.clone(); const dir = v().subVectors(cp, o); const l = dir.length(); const h = this.g.phys.ray(o, dir.normalize(), l + 0.2); if (h && h.d < l + 0.2) { cp.copy(o).addScaledVector(dir, Math.max(0.4, h.d - 0.25)); cp.y += 0.1; } this.shot({ p: cp, l: m, f }, { p: cp.clone().addScaledVector(s, 0.16).addScaledVector(d, 0.10), l: m, f: f - 1.2 }, 14, { cut, sway: 0.5 }); this.dofAt = q; }
  /** Orbit around a point. */
  orbit(c, r, h, a0, a1, dur, f = 42, ly = 1.2) { const C = V(c).clone(); this.shot({ p: [0, 0, 0], l: C, f }, null, dur, { path: (k, p, l) => { const a = lerp(a0, a1, k); p.set(C.x + Math.sin(a) * r, C.y + h, C.z + Math.cos(a) * r); l.copy(C); l.y += ly; } }); }
  get flat() { return this.yaw; }
  update(dt, input) {
    this.t += dt; const g = this.g, P = g.player, c = this.cam; const np = (this._np ||= v()), nl = (this._nl ||= v()); let fov = this.baseFov;
    if (this.mode === 'follow') {
      const pr = this.preset; const lk = input && g.playing ? input.look : { x: 0, y: 0 }; const moved = Math.abs(lk.x) + Math.abs(lk.y) > 0.0006; this.idle = moved ? 0 : this.idle + dt; const k = this.aimW > 0.5 ? 0.42 / this.zoom : 1; this.yaw -= lk.x * k; this.pitch = clamp(this.pitch + lk.y * k, this.aimW > 0.5 ? -1.1 : -0.55, 1.15);
      if (input?.hit('recenter')) this.recen = 0.4; if (this.recen > 0) { this.recen -= dt; this.yaw = dampAngle(this.yaw, P.heading, 12, dt); this.pitch = damp(this.pitch, 0.16, 8, dt); }
      const sp = Math.hypot(P.vel.x, P.vel.z); if (this.lockOn) { const t = this._pt(this.lockOn, v()); const want = Math.atan2(t.x - P.pos.x, t.z - P.pos.z); if (this.idle > 0.35) { this.yaw = dampAngle(this.yaw, want, 3.6, dt); this.pitch = damp(this.pitch, pr.pitch ?? 0.2, 2, dt); } } else if (this.idle > (P.mode === 'bike' ? 0.5 : 1.1) && sp > 1.2 && this.aimW < 0.1) { const dy = wrapAngle(P.heading - this.yaw); const s = P.mode === 'bike' ? 3.2 : Math.abs(Math.sin(dy)) * (Math.cos(dy) > -0.35 ? 1.25 : 0.25); this.yaw += dy * (1 - Math.exp(-s * dt)); this.pitch = damp(this.pitch, pr.pitch ?? 0.15, 0.9, dt); }
      const aim = P.aiming ? 1 : 0; this.aimW = damp(this.aimW, aim, 13, dt); const a = this.aimW;
      const tx = P.pos.x, tz = P.pos.z, ty = P.visY + this.lift * (P.height ?? 1); this.lead.x = damp(this.lead.x, P.vel.x * 0.085, 3, dt); this.lead.z = damp(this.lead.z, P.vel.z * 0.085, 3, dt); this.focus.x = damp(this.focus.x, tx + this.lead.x, 22, dt); this.focus.z = damp(this.focus.z, tz + this.lead.z, 22, dt); const dyv = ty - this.focus.y; this.focus.y = damp(this.focus.y, ty, P.grounded || Math.abs(dyv) > 1 ? 10 : 3.2, dt);
      const D = (pr.dist ?? this.dist) + clamp(sp - 5, 0, 8) * 0.12 + (this.lockOn ? 1.1 : 0); const cp = Math.cos(this.pitch), sn = Math.sin(this.pitch); const dir = (this._dir ||= v()).set(-Math.sin(this.yaw) * cp, sn, -Math.cos(this.yaw) * cp); const rt = (this._rt ||= v()).set(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); const o = (this._o ||= v()).copy(this.focus).addScaledVector(rt, (this.preset.side ?? this.side) * lerp(1, 1.35, a)); const w = g.phys.ray(this.focus, this._x2 = (this._x2 || v()).subVectors(o, this.focus).normalize(), 0.7); if (w) o.copy(this.focus).addScaledVector(this._x2, Math.max(0, w.d - 0.2));
      let want = lerp(D * (1 + Math.max(0, this.pitch) * 0.25), 1.15, a); const h = g.phys.ray(o, dir, want + 0.3); if (h) want = Math.min(want, Math.max(0.35, h.d - 0.28)); this.d = want < this.d ? damp(this.d, want, 26, dt) : damp(this.d, want, 4.5, dt); np.copy(o).addScaledVector(dir, this.d); if (g.phys.terrain) np.y = Math.max(np.y, g.phys.terrain.at(np.x, np.z) + 0.25); const wl = g.world?.water; if (wl && !this.under) { const wy = wl.at ? wl.at(np.x, np.z) : wl.y; if ((g.phys.terrain?.at(np.x, np.z) ?? -9) < wl.y) np.y = Math.max(np.y, wy + 0.35); } nl.copy(o).addScaledVector(dir, -6);
      this.fk = damp(this.fk, 0, 5, dt); fov = lerp((pr.fov ?? this.baseFov) + clamp(sp - 4.6, 0, 10) * 1.1 + this.fk * 9, 44 / this.zoom, a);
    } else if (this.mode === 'shot') {
      const s = this.s; s.t += dt; const k = s.e(clamp(s.t / s.dur)); const la = this._pt(s.a.l, v()), lb = this._pt(s.b.l, v()); np.lerpVectors(s.a.p, s.b.p, k); nl.lerpVectors(la, lb, k); if (s.path) s.path(k, np, nl); fov = lerp(s.a.f, s.b.f, k); const w = s.sway * 0.02; const L = np.distanceTo(nl); nl.x += noise2(this.t * 0.31, 1) * w * L * 0.35; nl.y += noise2(this.t * 0.27, 5) * w * L * 0.35; np.x += noise2(this.t * 0.2, 9) * w; np.y += noise2(this.t * 0.23, 13) * w;
    } else if (this.mode === 'rig') { this.rig(np, nl, dt); fov = this.rigFov ?? 55; }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.bt); const k = ease.io(this.blend); np.lerpVectors(this.bp, np.clone(), k); nl.lerpVectors(this.bl, nl.clone(), k); fov = lerp(this.bf, fov, k); }
    c.position.copy(np); this.look.copy(nl); c.up.set(0, 1, 0); c.lookAt(nl); if (this.roll) c.rotateZ(this.roll);
    this.trauma = Math.max(0, this.trauma - dt * 1.7); if (this.trauma > 0) { const k = this.trauma ** 2; const T = this.t * 26; c.rotateX(noise2(T, 1) * 0.035 * k); c.rotateY(noise2(T, 7) * 0.035 * k); c.rotateZ(noise2(T, 13) * 0.05 * k); }
    this.fov = damp(this.fov, fov, this.mode === 'shot' ? 30 : 9, dt); const wide = c.aspect < 1.2 ? 1 + (1.2 - c.aspect) * 0.55 : 1; const F = Math.min(100, this.fov * wide); if (Math.abs(c.fov - F) > 0.01) { c.fov = F; c.updateProjectionMatrix(); } c.updateMatrixWorld(); (this.fv ||= v()).subVectors(this.look, c.position);
    const near = this.mode === 'follow' && c.position.distanceTo(this._o || c.position) < 0.75; g.player.body.root.visible = !g.player.hidden && !near;
    // depth of field follows what the shot is about
    if (g.world) { const L = g.world.look; const want = this.mode === 'shot' ? (g.dofOn ?? 0.85) : 0; L.dof = damp(L.dof, want * (g.gfx.q.name === 'low' ? 0 : 1), 5, dt); L.focus = damp(L.focus, c.position.distanceTo(nl), 8, dt); }
  }
  onScreen(p) { const q = (this._q ||= v()).copy(p).project(this.cam); return { x: q.x, y: q.y, on: q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1, behind: q.z > 1 }; }
}
