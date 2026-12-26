// One basketball mechanic for the whole story: hold to rise onto your toes,
// let go at the top.
import * as THREE from 'three';
import { K } from '../levels/kit.js';
import { clamp, lerp, damp } from '../core/math.js';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Fly a ball from a to the rim. ok: 'swish' | 'rim' | 'miss'. */
export function fly(s, ball, a, rim, how, { T = null, bounce = true } = {}) {
  const g = s.g; const t0 = v().copy(a); const tgt = rim.clone(); const side = Math.random() < 0.5 ? -1 : 1; const dir = v().subVectors(rim, a).setY(0).normalize(); if (how === 'miss') tgt.addScaledVector(dir, 0.24).add(v(dir.z * 0.12 * side, 0.02, -dir.x * 0.12 * side)); if (how === 'rim') tgt.addScaledVector(dir, 0.12); const D = Math.hypot(rim.x - a.x, rim.z - a.z); const T0 = T || lerp(0.75, 1.15, clamp(D / 9)); const gr = 9.8; const vy = (tgt.y - t0.y + 0.5 * gr * T0 * T0) / T0; let t = 0, ph = 0, vel = v(); let floor = null; g.audio.sfx('whoosh', { v: 0.25 });
  return s.until((dt) => {
    t += dt; ball.rotation.x -= dt * 9; if (ph === 0) { const k = Math.min(1, t / T0); ball.position.set(lerp(t0.x, tgt.x, k), t0.y + vy * t - 0.5 * gr * t * t, lerp(t0.z, tgt.z, k)); if (k >= 1) { ph = 1; t = 0; if (how === 'miss') { g.audio.sfx('rim'); g.input.rumble(0.3, 0.2, 80); vel.copy(dir).multiplyScalar(-2.4).add(v(dir.z * side * 1.6, 3.1, -dir.x * side * 1.6)); } else { g.audio.sfx(how === 'rim' ? 'rim' : 'swish'); if (how === 'rim') { g.audio.sfx('swish'); } vel.set(dir.x * 0.3, -1.6, dir.z * 0.3); ball.position.copy(rim); g.input.rumble(0.2, 0.6, 90); } } return false; }
    vel.y -= gr * dt; ball.position.addScaledVector(vel, dt); if (floor === null) floor = g.phys.ground(ball.position.x, rim.y - 1, ball.position.z, 0.1, 9).y + 0.12; if (ball.position.y < floor) { ball.position.y = floor; if (vel.y < -1) g.audio.sfx('bounce', { v: clamp(-vel.y / 7) }); vel.y *= -0.62; vel.x *= 0.8; vel.z *= 0.8; } return t > (bounce ? 0.75 : 0.3);
  });
}
/** Take a shot. Returns {made, how, perfect}. */
export async function shoot(s, { rim, from, ball = null, win = 0.085, rate = 1.25, camera = true, tip = true, force = null, limit = 0, heel = true } = {}) {
  const g = s.g, P = s.me, dof0 = s.g.dofOn; const R = v(...rim); const own = !ball; ball ||= K.ball(s.st); if (from) { P.pos.x = from[0]; P.pos.z = from[1]; P.pos.y = g.phys.ground(from[0], P.pos.y + 1, from[1]).y; P.visY = P.pos.y; } const a = Math.atan2(R.x - P.pos.x, R.z - P.pos.z); P.heading = a; P.wantYaw = a; P.vel.set(0, 0, 0); g.control(false); g.noUse = true; const D = Math.hypot(R.x - P.pos.x, R.z - P.pos.z); if (camera) { const f = v(Math.sin(a), 0, Math.cos(a)), r = v(-Math.cos(a), 0, Math.sin(a)); const p = P.pos.clone().addScaledVector(f, -2.9).addScaledVector(r, 1.0); p.y += 1.55; const l = P.pos.clone().addScaledVector(f, D * 0.7); l.y = lerp(P.pos.y + 1.6, R.y, 0.62); g.cam.shot({ p, l, f: 46 }, null, 30, { cut: false, sway: 0.25 }); g.dofOn = 0; }
  const mid = 0.84; const hands = (u) => { const f = v(Math.sin(a), 0, Math.cos(a)); const h = P.body.b.handR.getWorldPosition(v()), l = P.body.b.handL.getWorldPosition(v()); return h.lerp(l, 0.5).addScaledVector(f, 0.05).add(v(0, 0.09 + u * 0.05, 0)); }; let u = 0, hold = false, rel = null, t = 0; P.pose('shoot', { u: 0 }); if (tip) s.tip(['jump', 'Hold to rise, let go at the top']); g.input.flush(); await s.wait(0.25);
  await s.until((dt) => { t += dt; const inp = g.input; const dn = inp.down('jump') || inp.down('act') || inp.down('snap'); if (dn && !hold) { hold = true; g.audio.sfx('tick', { v: 0.4 }); } if (hold) { u += dt * rate * (0.75 + u * 0.5); if (!dn || u >= 1.08) rel = Math.min(u, 1.08); } else if (limit && t > limit) { rel = 0.3; } P.anim.pose('shoot', { u: Math.min(1, u) }, 30); ball.position.copy(hands(u)); g.ui.meter(true, u / 1.1, (mid - win) / 1.1, (mid + win) / 1.1); return rel !== null; });
  const e = Math.abs(rel - mid); let how = e <= win * 0.45 ? 'swish' : e <= win ? 'rim' : 'miss'; if (force) how = force; if (how === 'swish') { g.audio.sfx('good', { v: 0.6 }); } g.ui.meter(false); if (tip) s.tip(null); const st0 = ball.position.clone(); P.pose('shoot', { u: 1.15 }); void heel; void damp; await fly(s, ball, st0, R, how); P.pose(null); g.noUse = false; g.dofOn = dof0; if (own) ball.removeFromParent(); return { made: how !== 'miss', how, perfect: how === 'swish', ball };
}
