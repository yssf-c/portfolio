// Procedural animation. A pose is 48 numbers; gait, air, gestures and authored
// poses are functions that write poses, blended together and finished with
// two-bone leg IK so feet plant instead of skating.
import * as THREE from 'three';
import { clamp, lerp, smooth, damp, Spring, TAU, wrapAngle } from '../core/math.js';

// layout
const HIP = 0, HR = 3, SP = 6, CH = 9, NK = 12, HD = 15, AL = 18, FL = 21, HL = 24, AR = 27, FR = 30, HR_ = 33, FT_L = 36, FT_R = 41, KN = 46; export const N = 48;
const v3 = () => new THREE.Vector3(), qt = () => new THREE.Quaternion(); const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _x = v3(), _y = v3(), _z = v3(), _a = v3(), _b = v3(), _c = v3(), _q = qt(), _q2 = qt(), _q3 = qt();
const set3 = (p, i, x, y, z) => { p[i] = x; p[i + 1] = y; p[i + 2] = z; };
const add3 = (p, i, x, y, z) => { p[i] += x; p[i + 1] += y; p[i + 2] += z; };
/** Set both arms; right side is mirrored. */
// yaw in the tables is "inward", whichever arm it is
const arms = (p, a, f, h = [0, 0, 0]) => { armL(p, a, f, h); armR(p, a, f, h); };
const armL = (p, a, f, h = [0, 0, 0]) => { set3(p, AL, a[0], -a[1], a[2]); set3(p, FL, f[0], -f[1], f[2]); set3(p, HL, ...h); };
const armR = (p, a, f, h = [0, 0, 0]) => { set3(p, AR, a[0], a[1], -a[2]); set3(p, FR, f[0], f[1], -f[2]); set3(p, HR_, h[0], -h[1], -h[2]); };
const feet = (p, lx, ly, lz, lp, rx, ry, rz, rp, yaw = 0.18) => { p[FT_L] = lx; p[FT_L + 1] = ly; p[FT_L + 2] = lz; p[FT_L + 3] = lp; p[FT_L + 4] = yaw; p[FT_R] = -rx; p[FT_R + 1] = ry; p[FT_R + 2] = rz; p[FT_R + 3] = rp; p[FT_R + 4] = -yaw; };

export function idle(p, t, k = 1, seed = 0) {
  p.fill(0); const b = Math.sin(t * 1.7 + seed), w = Math.sin(t * 0.43 + seed * 2.1), w2 = Math.sin(t * 0.29 + seed); set3(p, HIP, w * 0.012 * k, -0.012 + b * 0.003, 0); set3(p, HR, 0.0, w2 * 0.05 * k, w * 0.022 * k); set3(p, SP, 0.02 + b * 0.008, 0, -w * 0.02 * k); set3(p, CH, b * 0.016 - 0.01, -w2 * 0.05, -w * 0.012); set3(p, HD, 0.01 - b * 0.012, Math.sin(t * 0.37 + seed * 3) * 0.12 * k, w * 0.02);
  arms(p, [0.03 + b * 0.012, 0, -0.25 + b * 0.008], [-0.22, 0, 0.02], [0, 0, 0.05]); p[AL] += w * 0.03; p[AR] -= w * 0.03; feet(p, 0.098, 0, 0.015, 0, 0.102, 0, -0.02, 0, 0.2);
}

export const stride = (v) => 0.72 + 0.42 * v;
export const stance = (v) => lerp(0.62, 0.32, smooth(1.6, 4.8, v));
function foot(p, o, ph, side, v, run, w) {
  ph -= Math.floor(ph); const s = stance(v), E = stride(v) * s; let y = 0, z, pi; const lift = lerp(0.07, 0.30, run) + smooth(5.5, 8, v) * 0.1;
  if (ph < s) { const u = ph / s; z = lerp(E * 0.52, -E * 0.48, u); pi = u < 0.18 ? lerp(-0.34, 0, u / 0.18) * (1 - run * 0.65) : 0; const h = smooth(0.62, 1, u); pi += h * lerp(0.62, 0.85, run); y = h * h * lerp(0.075, 0.10, run); } else { const u = (ph - s) / (1 - s); const e = u * u * (3 - 2 * u); z = lerp(-E * 0.48, E * 0.52, e); const a = Math.sin(Math.PI * Math.min(1, u * 1.04)); y = lerp(lerp(0.075, 0.1, run), 0, smooth(0, 0.7, u)) + a * lift * (1 - 0.25 * u); pi = lerp(lerp(0.62, 1.15, run), -0.32 * (1 - run * 0.5), smooth(0.05, 0.85, u)); }
  p[o] = side * lerp(0.082, 0.052, run) * w; p[o + 1] = y; p[o + 2] = z + lerp(0.0, -0.05, run); p[o + 3] = pi; p[o + 4] = side * lerp(0.12, 0.04, run);
}
export function gait(p, ph, v, { limp = 0, carry = 0 } = {}) {
  p.fill(0); const run = smooth(2.1, 4.6, v), sp = smooth(5.2, 7.6, v), c = Math.cos(ph * TAU), s4 = Math.cos((ph - stance(v) / 2) * 2 * TAU); const A = lerp(0.016, -0.042, run); set3(p, HIP, Math.sin((ph - stance(v) / 2 + 0.25) * TAU) * lerp(0.016, 0.006, run), lerp(-0.02, -0.055, run) + A * s4, 0);
  const tw = lerp(0.1, 0.2, run); set3(p, HR, lerp(0.03, 0.1, run) + sp * 0.07, -tw * c, Math.sin((ph - stance(v) / 2 + 0.25) * TAU) * lerp(0.035, 0.05, run)); set3(p, SP, lerp(0.02, 0.09, run) + sp * 0.05, tw * 0.9 * c, 0); set3(p, CH, lerp(0.0, 0.04, run), tw * 1.25 * c, 0); set3(p, NK, -lerp(0.0, 0.09, run) - sp * 0.05, -tw * 0.55 * c, 0); set3(p, HD, -lerp(0.0, 0.09, run) - sp * 0.05 - A * 0.4 * Math.cos((ph - stance(v) / 2) * 2 * TAU + 0.8), -tw * 0.5 * c, 0);
  const sw = lerp(0.36, 0.86, run) + sp * 0.18, bend = lerp(0.3, 1.55, run); for (const [o, f, h, k, m] of [[AL, FL, HL, 1, 1], [AR, FR, HR_, -1, -1]]) { const q = k * c; p[o] = sw * q * (q > 0 ? 1 : 0.85) + lerp(0.02, 0.05, run); p[o + 1] = m * lerp(0, -0.22, run) * (q < 0 ? 1 : 0.2); p[o + 2] = m * (lerp(-0.24, -0.16, run) + run * 0.05 * q); p[f] = -bend - q * lerp(-0.12, -0.22, run) * (q < 0 ? 1.6 : 1) * -1 * 0 - lerp(0.1, 0.25, run) * Math.max(0, -q); p[f + 1] = -m * run * 0.3; p[h] = -0.05; }
  foot(p, FT_L, ph, 1, v, run, 1); foot(p, FT_R, ph + 0.5, -1, v, run, 1);
  if (limp) { // stiff right leg in the boot: short stance, a hitch, a sway
    const r = (ph + 0.5) % 1; const st = r < 0.55; const k = limp; p[FT_R + 1] = lerp(p[FT_R + 1], st ? 0 : 0.05 * Math.sin(((r - 0.55) / 0.45) * Math.PI), k); p[FT_R + 3] = lerp(p[FT_R + 3], 0, k * 0.92); p[FT_R + 2] = lerp(p[FT_R + 2], p[FT_R + 2] * 0.62 + 0.03, k); p[FT_R] -= 0.035 * k; const h = Math.sin((r / 0.55) * Math.PI) * (st ? 1 : 0); set3(p, HIP, lerp(p[0], -0.035 * h, k), p[1] + k * (0.012 * h - 0.012), 0); p[HR + 2] += k * 0.085 * h; p[SP + 2] -= k * 0.1 * h; p[CH + 2] -= k * 0.06 * h; p[AL + 2] += k * 0.2 * h; p[AR] *= 1 - 0.5 * k; }
  if (carry) { arms(p, [-0.62, 0, -0.12], [-1.05, 0.1, 0.12]); }
}
function air(p, vy, t) { p.fill(0); const r = smooth(-1.5, 4, vy), f = smooth(0, -9, vy); set3(p, HIP, 0, 0, 0); set3(p, HR, lerp(0.06, -0.06, r) + f * 0.06, 0, 0); set3(p, SP, 0.08 * r + 0.1 * f, 0, 0); set3(p, HD, -0.1 * r + 0.24 * f, 0, 0); const fl = Math.sin(t * 13) * 0.12 * f; set3(p, AL, lerp(-0.35, -0.9, r), 0.1, lerp(0.75, 0.15, r) + f * 0.35 + fl); set3(p, FL, -0.75, 0, 0.2); set3(p, AR, lerp(-0.1, 0.7, r), -0.1, -(lerp(0.8, 0.1, r) + f * 0.35 - fl)); set3(p, FR, -0.9, 0, -0.2); feet(p, 0.085, lerp(0.16, 0.36, r) - f * 0.06, lerp(0.10, 0.24, r), lerp(0.2, 0.45, r), 0.085, lerp(0.06, 0.05, r) + f * 0.12, lerp(-0.08, -0.24, r), lerp(0.35, 0.95, r), 0.08); }

/** Authored poses. Each writes into p; t is time, a is free data. */
export const POSES = {
  sit(p, t, a = {}) { idle(p, t, 0.4, a.seed || 0); const h = a.h ?? 0.45; p[HIP + 1] = h - 0.80 + 0.09; p[HIP + 2] = a.back ?? 0; set3(p, HR, -0.12, 0, 0); set3(p, SP, 0.16, 0, 0); arms(p, [-0.52, 0, -0.16], [-0.72, 0.24, 0.1], [0.15, 0, 0]); feet(p, 0.12, 0, 0.42, 0, 0.12, 0, 0.40, 0, 0.12); p[HD] = 0.05 + Math.sin(t * 0.9) * 0.02; },
  sitGround(p, t, a = {}) { idle(p, t, 0.4, a.seed || 0); p[HIP + 1] = -0.70; set3(p, HR, -0.22, 0, 0); set3(p, SP, 0.28, 0, 0); set3(p, CH, 0.12, 0, 0); arms(p, [-0.78, 0, -0.1], [-0.62, 0.45, 0.25]); feet(p, 0.13, 0.0, 0.46, 0, 0.13, 0.0, 0.42, 0, 0.1); p[KN] = 0.35; p[KN + 1] = 0.35; },
  couch(p, t) { POSES.sit(p, t, { h: 0.42 }); set3(p, HR, -0.42, 0, 0); set3(p, SP, 0.1, 0, 0); set3(p, NK, 0.2, 0, 0); feet(p, 0.12, 0, 0.46, 0, 0.1, 0.36, 0.74, -0.5, 0.1); arms(p, [-0.3, 0, -0.2], [-0.85, 0.4, 0.2]); },
  lie(p, t) { p.fill(0); set3(p, HIP, 0, -0.62, 0); set3(p, HR, -1.5, 0, 0); p[SP] = 0.02 + Math.sin(t * 1.2) * 0.012; arms(p, [0.05, 0, -0.12], [-0.3, 0.3, 0]); feet(p, 0.1, 0.19, 0.76, -1.5, 0.1, 0.19, 0.75, -1.5, 0.15); },
  wave(p, t) { idle(p, t, 0.6); armR(p, [-0.25, 0.1, 2.15], [-0.35, 0.2, 0.55 + Math.sin(t * 9) * 0.38], [0, 0, Math.sin(t * 9) * 0.2]); p[HD + 2] = 0.08; p[SP + 2] = -0.05; },
  cross(p, t, a = {}) { idle(p, t, 0.7, a.seed || 0); armL(p, [-0.62, 0.35, -0.24], [-1.5, 0.9, 0.35]); armR(p, [-0.56, 0.35, -0.2], [-1.38, 0.95, 0.3]); },
  folded(p, t, a = {}) { idle(p, t, 0.25, a.seed || 0); armL(p, [-0.34, 0.2, -0.2], [-0.95, 0.62, 0.35]); armR(p, [-0.36, 0.2, -0.2], [-0.95, 0.62, 0.35]); set3(p, CH, -0.05, 0, 0); },
  behind(p, t, a = {}) { idle(p, t, 0.4, a.seed || 0); arms(p, [0.42, 0.25, -0.12], [-0.45, 0.9, 0.42]); set3(p, CH, -0.08, 0, 0); },
  hips(p, t, a = {}) { idle(p, t, 0.8, a.seed || 0); arms(p, [0.25, -0.2, 0.42], [-1.0, 1.05, 0.25]); },
  point(p, t) { idle(p, t, 0.5); armR(p, [-1.45, 0.12, 0.02], [-0.08, 0, 0]); p[CH + 1] = 0.12; },
  phone(p, t) { idle(p, t, 0.5); armR(p, [-0.62, 0.3, -0.06], [-1.75, 0.35, 0.1]); set3(p, HD, 0.32, -0.08, 0); },
  camera(p, t, a = {}) { idle(p, t, 0.2); arms(p, [-1.12, 0.34, 0.02], [-1.62, 0.62, 0.3]); set3(p, HD, 0.02, 0, 0); set3(p, SP, 0.05, 0, 0); feet(p, 0.11, 0, 0.11, 0, 0.12, 0, -0.10, 0, 0.18); p[SP] -= (a.pitch || 0) * 0.4; },
  aim(p, t, a = {}) { idle(p, t, 0.2); armL(p, [-1.5, 0.05, -0.12], [-0.08, 0, 0]); armR(p, [0.3, 0, -0.1], [-1.5, 0.2, 0]); set3(p, CH, 0, -0.35, 0); set3(p, HD, 0, 0.35, 0); feet(p, 0.13, 0, 0.16, 0, 0.13, 0, -0.18, 0, 0.3); p[HIP + 1] = -0.05; p[AL] -= (a.pitch || 0); },
  zip(p, t) { p.fill(0); set3(p, HR, 0.62, 0, 0); set3(p, SP, -0.1, 0, 0); set3(p, HD, -0.5, 0, 0); armL(p, [-2.35, 0, -0.1], [-0.15, 0, 0]); armR(p, [0.65, 0, 0.15], [-0.4, 0, 0]); feet(p, 0.09, 0.32, -0.42, 1.1, 0.08, 0.22 + Math.sin(t * 9) * 0.05, -0.52, 1.25, 0.05); },
  hang(p, t) { p.fill(0); const w = Math.sin(t * 2.1) * 0.12; arms(p, [-2.75, 0, -0.12], [-0.25, 0, 0]); set3(p, HR, 0.05 + w, 0, 0); set3(p, HD, -0.25, 0, 0); feet(p, 0.08, 0.1, -0.06 - w * 0.6, 0.5, 0.08, 0.14, -0.12 - w * 0.7, 0.6, 0.05); },
  clip(p, t) { idle(p, t, 0.1); p[HIP + 1] = -0.16; p[HIP + 2] = -0.04; arms(p, [-1.35, 0.1, 0.15], [-0.75, 0.1, 0.1]); set3(p, SP, 0.3, 0, 0); set3(p, HD, 0.22 + Math.sin(t * 17) * 0.015, 0, 0); feet(p, 0.17, 0, 0.08, 0, 0.17, 0, -0.1, 0, 0.3); },
  crouch(p, t) { idle(p, t, 0.2); p[HIP + 1] = -0.27; p[HIP + 2] = -0.05; set3(p, HR, 0.38, 0, 0); set3(p, SP, 0.2, 0, 0); set3(p, HD, -0.42, 0, 0); arms(p, [-0.2, 0, -0.12], [-0.9, 0.2, 0.1]); feet(p, 0.12, 0, 0.17, 0, 0.12, 0.03, -0.15, 0.4, 0.2); },
  surf(p, t, a = {}) { p.fill(0); const c = a.crouch ?? 0.3, l = a.lean || 0; set3(p, HIP, 0, -0.14 - c * 0.24, -0.02); set3(p, HR, 0.28 + c * 0.2, 1.05, l * 0.25); set3(p, SP, 0.22, -0.28, 0); set3(p, CH, 0.05, -0.3, 0); set3(p, NK, -0.1, -0.22, 0); set3(p, HD, -0.25, -0.2, 0); armL(p, [-0.6 - l * 0.3, 0, 0.72 + Math.sin(t * 3) * 0.07], [-0.32, 0, 0.1]); armR(p, [0.32 + l * 0.3, 0, 0.78 + Math.sin(t * 2.6) * 0.08], [-0.4, 0, 0.1]); p[FT_L] = 0.02; p[FT_L + 1] = 0; p[FT_L + 2] = 0.30; p[FT_L + 3] = 0; p[FT_L + 4] = 1.0; p[FT_R] = -0.02; p[FT_R + 1] = 0; p[FT_R + 2] = -0.30; p[FT_R + 3] = 0; p[FT_R + 4] = 1.35; },
  prone(p, t, a = {}) { p.fill(0); const s = Math.sin(t * (a.rate ?? 4.2)); set3(p, HIP, 0, -0.68, 0); set3(p, HR, 1.42, 0, 0); set3(p, SP, -0.2, 0, 0); set3(p, CH, -0.26, 0, 0); set3(p, NK, -0.4, 0, 0); set3(p, HD, -0.45, 0, 0); const k = a.rate === 0 ? 0 : 1; armL(p, [-1.75 + s * 0.95 * k, 0.1, 0.35], [-0.35 - 0.3 * Math.max(0, s) * k, 0, 0]); armR(p, [-1.75 - s * 0.95 * k, 0.1, 0.35], [-0.35 - 0.3 * Math.max(0, -s) * k, 0, 0]); feet(p, 0.07, 0.10, -0.74, 1.5, 0.07, 0.12, -0.74, 1.5, 0.05); },
  swim(p, t, a = {}) { p.fill(0); const s = Math.sin(t * 3.2), c = Math.cos(t * 3.2); set3(p, HIP, 0, -0.35, 0); set3(p, HR, 1.05, 0, s * 0.08); set3(p, SP, -0.15, 0, 0); set3(p, NK, -0.35, 0, 0); set3(p, HD, -0.4, 0, 0); armL(p, [-1.9 + s * 0.9, 0.1, 0.4 + c * 0.3], [-0.5, 0, 0.1]); armR(p, [-1.9 + s * 0.9, 0.1, 0.4 + c * 0.3], [-0.5, 0, 0.1]); feet(p, 0.1, 0.18 + Math.sin(t * 7) * 0.09, -0.62, 1.2, 0.1, 0.18 - Math.sin(t * 7) * 0.09, -0.62, 1.2, 0.1); },
  bike(p, t, a = {}) { p.fill(0); const ph = a.ph || 0, l = a.lean || 0; set3(p, HIP, 0, 0.18, -0.17); set3(p, HR, 0.52, 0, 0); set3(p, SP, 0.22, 0, 0); set3(p, CH, 0.12, 0, 0); set3(p, NK, -0.3, 0, 0); set3(p, HD, -0.42, -l * 0.3, 0); arms(p, [-1.32, 0.1, -0.12], [-0.42, 0.05, 0.0], [0.4, 0, 0]); const R = 0.17; const cy = 0.31, cz = 0.06; p[FT_L] = 0.1; p[FT_L + 1] = cy + Math.sin(ph) * R - 0.0; p[FT_L + 2] = cz + Math.cos(ph) * R; p[FT_L + 3] = 0.18 + Math.sin(ph) * 0.18; p[FT_R] = -0.1; p[FT_R + 1] = cy - Math.sin(ph) * R; p[FT_R + 2] = cz - Math.cos(ph) * R; p[FT_R + 3] = 0.18 - Math.sin(ph) * 0.18; },
  drive(p, t) { POSES.sit(p, t, { h: 0.4 }); arms(p, [-0.95, 0.05, -0.1], [-0.72, 0.1, 0.05]); },
  dash(p, t) { gait(p, 0.12, 7); set3(p, HR, 0.62, 0, 0); set3(p, SP, 0.25, 0, 0); set3(p, HD, -0.5, 0, 0); arms(p, [0.95, 0, 0.0], [-0.2, 0, 0]); p[HIP + 1] = -0.16; },
  slide(p, t) { p.fill(0); set3(p, HIP, 0, -0.5, -0.06); set3(p, HR, -0.62, 0.2, 0.1); set3(p, SP, 0.3, 0, 0); set3(p, HD, 0.3, 0, 0); armL(p, [0.6, 0, 0.35], [-0.2, 0, 0]); armR(p, [-0.5, 0, 0.6], [-0.4, 0, 0]); feet(p, 0.09, 0.0, 0.66, -0.4, 0.12, 0.05, 0.28, 0.1, 0.1); p[KN + 1] = 0.8; },
  snap(p, t) { POSES.camera(p, t); p[HIP + 1] = -0.10; feet(p, 0.15, 0, 0.2, 0, 0.15, 0, -0.2, 0, 0.25); p[SP + 1] = 0.12; },
  hold(p, t) { idle(p, t, 0.5); arms(p, [-0.75, 0.18, -0.12], [-1.15, 0.35, 0.18], [-0.2, 0, 0]); },
  shoot(p, t, a = {}) { idle(p, t, 0.1); const u = a.u ?? 0; const dip = Math.sin(clamp(u / 0.35) * Math.PI) * 0.17, up = smooth(0.25, 0.8, u); p[HIP + 1] = -dip + up * 0.05; armR(p, [lerp(-0.8, -2.45, up), 0.12, lerp(-0.1, 0.02, up)], [lerp(-1.6, -1.2 + smooth(0.8, 1, u) * 1.05, up), 0.1, 0], [lerp(-0.5, smooth(0.8, 1, u) * 1.0 - 0.6, up), 0, 0]); armL(p, [lerp(-0.8, -2.15, up), 0.25, 0.02], [lerp(-1.5, -1.3, up), 0.45, 0]); set3(p, HD, -0.22 * up, 0, 0); feet(p, 0.13, up * 0.035, 0.05, up * 0.5, 0.13, up * 0.03, -0.05, up * 0.45, 0.1); },
  pour(p, t, a = {}) { idle(p, t, 0.2); const h = a.h ?? 0.5; armR(p, [lerp(-0.9, -2.0, h), 0.25, 0.08], [lerp(-0.7, -0.5, h), 0.2, 0], [0.5, 0, 0]); armL(p, [-0.72, 0.2, -0.1], [-0.72, 0.45, 0.1]); set3(p, HD, lerp(0.35, 0.18, h), -0.12, 0); set3(p, SP, 0.1, 0, 0); },
  hurt(p, t) { p.fill(0); set3(p, HIP, 0, -0.58, -0.05); set3(p, HR, 0.28, 0.25, 0.12); set3(p, SP, 0.42, 0, 0); set3(p, CH, 0.18, 0, 0); set3(p, HD, 0.35 + Math.sin(t * 2.4) * 0.03, 0, 0); armR(p, [-0.62, 0.2, 0.05], [-0.7, 0.3, 0]); armL(p, [-0.2, 0, 0.25], [-0.25, 0, 0]); feet(p, 0.12, 0, 0.30, 0, 0.16, 0.02, 0.12, 0.3, 0.2); p[KN + 1] = 0.9; },
  heel(p, t, a = {}) { POSES.sit(p, t, { h: 0.46 }); const u = a.u ?? 0; p[FT_R + 1] = u * 0.08; p[FT_R + 3] = u * 0.55; p[HD] = 0.35; },
  balance(p, t, a = {}) { idle(p, t, 0.1); const l = a.l ?? 0; p[HIP] = -0.07 + l * 0.03; p[HR + 2] = l * 0.18; p[SP + 2] = -l * 0.32; feet(p, 0.13, 0.26, -0.18, 0.7, 0.03, 0, 0, 0, 0.05); armL(p, [-0.1, 0, 0.75 - l * 0.6], [-0.2, 0, 0.1]); armR(p, [-0.1, 0, 0.75 + l * 0.6], [-0.2, 0, 0.1]); },
  drop(p, t, a = {}) { idle(p, t, 0.1); const u = a.u ?? 0; p[HIP + 1] = 0.05 - u * 0.12; feet(p, 0.12, 0.09, -0.12, 0.6, 0.05, 0.05 - u * 0.12, 0.02, 0.55 - u * 0.95, 0.05); arms(p, [-0.85, 0.1, -0.05], [-0.75, 0.1, 0]); p[HD] = 0.3; },
  hop(p, t, a = {}) { idle(p, t, 0.1); const c = a.c ?? 0, y = a.air ?? 0, s = a.leg ?? -1; p[HIP] = s * 0.06; p[HIP + 1] = -c * 0.2 + y * 0.03; set3(p, HR, c * 0.3 - y * 0.06, 0, 0); set3(p, SP, c * 0.22, 0, 0); p[HD] = 0.12 - c * 0.2; const f = [0.03, 0, 0.02 - y * 0.1, y * 0.7], u = [0.12, 0.24 + y * 0.06, -0.2 + y * 0.22, 0.8]; if (s < 0) feet(p, ...u, ...f, 0.05); else feet(p, ...f, ...u, 0.05); arms(p, [lerp(0.5, -0.7, clamp(1 - c)), 0, 0.3 + y * 0.5], [-0.6, 0, 0.1]); },
  cheer(p, t) { idle(p, t, 0.6); const s = Math.abs(Math.sin(t * 6)); arms(p, [-2.5, 0, 0.25 + s * 0.2], [-0.5, 0, 0.2]); p[HIP + 1] = -0.03 + s * 0.05; },
  chess(p, t) { POSES.sit(p, t, { h: 0.46 }); set3(p, SP, 0.35, 0, 0); armR(p, [-0.85, 0.2, 0], [-0.8, 0.2, 0]); armL(p, [-0.72, 0.3, -0.05], [-1.9, 0.6, 0.2]); p[HD] = 0.25; },
  paddle(p, t, a = {}) { POSES.sitGround(p, t, a); const s = Math.sin(a.ph || 0), k = a.k ?? 1; p[HIP + 1] = -0.72; set3(p, SP, 0.22, -s * 0.3 * k, 0); set3(p, CH, 0.08, -s * 0.28 * k, s * 0.08); armL(p, [-1.12 - s * 0.42 * k, 0.12, -0.02 + Math.max(0, -s) * 0.25], [-0.62 + s * 0.34 * k, 0.15, 0]); armR(p, [-1.12 + s * 0.42 * k, 0.12, -0.02 + Math.max(0, s) * 0.25], [-0.62 - s * 0.34 * k, 0.15, 0]); feet(p, 0.1, 0.02, 0.62, -0.5, 0.1, 0.02, 0.62, -0.5, 0.1); set3(p, HD, -0.08, s * 0.25 * k, 0); },
  float(p, t) { p.fill(0); arms(p, [-0.2, 0, 0.6 + Math.sin(t) * 0.1], [-0.3, 0, 0.1]); set3(p, HR, 0.1, 0, Math.sin(t * 0.7) * 0.05); feet(p, 0.09, 0.05, -0.05, 0.6, 0.09, 0.09, -0.14, 0.7, 0.1); },
};

/** Two-bone leg solve in the figure's own space. */
function solveLeg(body, side, hipQ, hipP, p, o, kn, groundY) {
  const J = body.J, b = body.b; const lg = b['leg' + side], sh = b['shin' + side], ft = b['foot' + side]; const l1 = body[`l1${side}`] ||= Math.hypot(J['shin' + side][0] - J['leg' + side][0], J['shin' + side][1] - J['leg' + side][1], J['shin' + side][2] - J['leg' + side][2]), l2 = body[`l2${side}`] ||= Math.hypot(J['foot' + side][0] - J['shin' + side][0], J['foot' + side][1] - J['shin' + side][1], J['foot' + side][2] - J['shin' + side][2]);
  const H = _a.copy(lg.userData.rest).applyQuaternion(hipQ).add(hipP); const T = _b.set(p[o], p[o + 1] + J['foot' + side][1] + groundY, p[o + 2]); const D = _c.subVectors(T, H); let d = D.length(); const L = l1 + l2 - 0.0015; if (d > L) { D.multiplyScalar(L / d); d = L; } if (d < 0.12) d = 0.12; const Dn = D.clone().normalize(); const yaw = p[o + 4]; const sg = side === 'L' ? 1 : -1; const pole = _z.set(Math.sin(yaw) + sg * kn, 0.12, Math.cos(yaw)).normalize(); if (Math.abs(Dn.z) > 0.5) pole.y += Dn.z > 0 ? 0.9 : -0.9; if (hipQ && Math.abs(p[HR]) > 1) pole.set(0, p[HR] > 0 ? -1 : 1, 0);
  const n = pole.addScaledVector(Dn, -pole.dot(Dn)).normalize(); const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); const K = Dn.clone().multiplyScalar(ca * l1).addScaledVector(n, sa * l1); const d1 = K.clone().normalize(), d2 = Dn.clone().multiplyScalar(d).sub(K).normalize();
  const basis = (dir, q) => { _y.copy(dir).negate(); _x.crossVectors(_y, n).normalize(); const z = _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, z); return q.setFromRotationMatrix(_m); }; const nn = n.clone(); const q1 = basis(d1, _q); lg.quaternion.copy(_q3.copy(hipQ).invert()).multiply(q1); n.copy(nn); const q1c = q1.clone(); const q2 = basis(d2, _q2); sh.quaternion.copy(q1c.invert()).multiply(q2); _e.set(p[o + 3], yaw, 0, 'YXZ'); ft.quaternion.copy(q2.clone().invert()).multiply(_q3.setFromEuler(_e));
}

export class Animator {
  constructor(body) { this.body = body; this.p = new Float32Array(N); this.a = new Float32Array(N); this.c = new Float32Array(N); this.o = new Float32Array(N); this.cur = new Float32Array(N); idle(this.cur, 0); this.phase = 0; this.t = Math.random() * 20; this.seed = Math.random() * 9; this.walkW = 0; this.airW = 0; this.over = null; this.overW = 0; this.prev = null; this.prevW = 0; this.land = new Spring(190, 19); this.lean = 0; this.pitch = 0; this.packS = new Spring(150, 11); this.look = null; this.lookW = 0; this.lx = this.ly = 0; this.limp = 0; this.steps = null; this.groundL = this.groundR = 0; this.gDrop = 0; this.talk = 0; this.blend = 14; this.rate = 1; }
  /** Hold an authored pose (name + live data) until cleared with null. */
  pose(name, data = {}, speed = 9) { if (!name) { this.over = null; this.overSpeed = speed; return; } if (this.over?.name === name) { this.over.data = data; return; } this.over = { name, data }; this.overSpeed = speed; }
  update(dt, s = {}) {
    dt = Math.min(dt, 0.05); this.t += dt; const { speed = 0, grounded = true, vy = 0, turn = 0, accel = 0, ground = null } = s; const { p, a, c } = this;
    idle(p, this.t, 1 - clamp(speed), this.seed); const w = (this.walkW = damp(this.walkW, clamp(speed / 0.9), 14, dt));
    if (speed > 0.05) { const was = this.phase; this.phase += (dt * speed) / stride(speed) * (this.limp ? 1.25 : 1); if (this.steps && grounded) { const st = stance(speed); if (Math.floor(was) !== Math.floor(this.phase)) this.steps('L', speed); if (Math.floor(was + 0.5) !== Math.floor(this.phase + 0.5)) this.steps('R', speed); void st; } }
    if (w > 0.002) { gait(a, this.phase, Math.max(0.5, speed), { limp: this.limp, carry: s.carry }); for (let i = 0; i < N; i++) p[i] = lerp(p[i], a[i], w); }
    this.airW = damp(this.airW, grounded ? 0 : 1, grounded ? 18 : 11, dt); if (this.airW > 0.002) { air(c, vy, this.t); for (let i = 0; i < N; i++) p[i] = lerp(p[i], c[i], this.airW); }
    this.lean = damp(this.lean, clamp(turn * speed * 0.014, -0.3, 0.3), 7, dt); this.pitch = damp(this.pitch, clamp(accel * 0.014, -0.2, 0.2), 7, dt); p[HR + 2] -= this.lean; p[HR] += this.pitch; p[SP] += this.pitch * 0.5; p[HD + 2] += this.lean * 0.55; p[HD + 1] += clamp(turn * 0.08, -0.35, 0.35) * w;
    const l = this.land.step(dt, 0); p[HIP + 1] += l; p[SP] += -l * 1.1; p[HD] += l * 0.7; p[AL + 2] -= l * 1.6; p[AR + 2] += l * 1.6;
    if (this.talk > 0) { const t = this.t, k = this.talk * (1 - w) * (this.over ? 0.35 : 1); add3(p, AR, -0.28 * k + Math.sin(t * 2.3) * 0.16 * k, 0, 0.05 * k); add3(p, FR, (-0.75 + Math.sin(t * 3.1) * 0.35) * k, -0.25 * k, 0); add3(p, AL, (-0.12 + Math.sin(t * 1.7 + 1) * 0.1) * k, 0, 0); add3(p, FL, (-0.45 + Math.sin(t * 2.2 + 2) * 0.3) * k, 0.15 * k, 0); add3(p, HD, Math.sin(t * 2.9) * 0.05 * k, Math.sin(t * 1.3) * 0.07 * k, Math.sin(t * 1.9) * 0.05 * k); }
    this.overW = damp(this.overW, this.over ? 1 : 0, this.overSpeed || 9, dt); if (this.over) { POSES[this.over.name](this.o, this.t, this.over.data); this.lastOver = this.over; } else if (this.lastOver && this.overW > 0.01) POSES[this.lastOver.name](this.o, this.t, this.lastOver.data); if (this.overW > 0.004) for (let i = 0; i < N; i++) p[i] = lerp(p[i], this.o[i], this.overW);
    // chase the target pose so nothing ever snaps
    const k = 1 - Math.exp(-(this.over ? 16 : 26) * dt), kf = 1 - Math.exp(-(speed > 0.4 ? 60 : 18) * dt); const q = this.cur; for (let i = 0; i < N; i++) q[i] += (p[i] - q[i]) * (i >= FT_L ? kf : k);
    this.apply(q, dt, ground, s);
  }
  apply(q, dt, ground, s) {
    const { body } = this, b = body.b; let gl = 0, gr = 0; if (ground) { gl = ground.L; gr = ground.R; } this.groundL = damp(this.groundL, gl, 22, dt); this.groundR = damp(this.groundR, gr, 22, dt); const drop = Math.min(0, this.groundL, this.groundR); this.gDrop = damp(this.gDrop, drop, 16, dt);
    const h = b.hips; h.position.copy(h.userData.rest); h.position.x += q[0]; h.position.y += q[1] + this.gDrop; h.position.z += q[2]; _e.set(q[HR], q[HR + 1], q[HR + 2], 'YXZ'); h.quaternion.setFromEuler(_e); const E = (n, i) => { _e.set(q[i], q[i + 1], q[i + 2], 'YXZ'); b[n].quaternion.setFromEuler(_e); }; E('spine', SP); E('chest', CH); E('neck', NK);
    // head tracking
    let tx = 0, ty = 0; if (this.look) { _a.copy(this.look); body.root.worldToLocal(_a); const hy = body.J.head[1] + 0.12; const yw = Math.atan2(_a.x, _a.z); const pt = -Math.atan2(_a.y - hy, Math.hypot(_a.x, _a.z)); if (Math.abs(yw) < 2.0) { tx = clamp(pt, -0.55, 0.5); ty = clamp(yw, -1.15, 1.15); } } this.lookW = damp(this.lookW, this.look ? 1 : 0, 6, dt); this.lx = damp(this.lx, tx, 7, dt); this.ly = damp(this.ly, ty, 7, dt); const lw = this.lookW; _e.set(q[NK] + this.lx * 0.35 * lw, q[NK + 1] + this.ly * 0.4 * lw, q[NK + 2], 'YXZ'); b.neck.quaternion.setFromEuler(_e); _e.set(q[HD] * (1 - lw * 0.6) + this.lx * 0.6 * lw, q[HD + 1] * (1 - lw * 0.7) + this.ly * 0.55 * lw, q[HD + 2], 'YXZ'); b.head.quaternion.setFromEuler(_e);
    E('armL', AL); E('foreL', FL); E('handL', HL); E('armR', AR); E('foreR', FR); E('handR', HR_); solveLeg(body, 'L', h.quaternion, h.position, q, FT_L, q[KN], this.groundL); solveLeg(body, 'R', h.quaternion, h.position, q, FT_R, q[KN + 1], this.groundR);
    const pk = this.packS.step(dt, clamp(-(s.vy || 0) * 0.006 + (this._hy !== undefined ? (this._hy - q[1]) * 5 : 0), -0.05, 0.08)); this._hy = q[1]; b.pack.position.copy(b.pack.userData.rest); b.pack.position.y += pk * 0.35; b.pack.rotation.x = pk * 0.8; body.face(dt, this.t);
  }
}
export { wrapAngle };
