// Geometry builder: stack transforms, stamp primitives, get one merged mesh.
import * as THREE from 'three';
import { solid, solid2, PAT } from './materials.js';
import { clamp, rng, spline, TAU, fbm } from '../core/math.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3();
const colCache = new Map();
const rgb = (c) => { let v = colCache.get(c); if (!v) { _c.set(c); v = [_c.r, _c.g, _c.b]; colCache.set(c, v); } return v; };
const geoCache = new Map();
const geo = (key, make) => { let g = geoCache.get(key); if (!g) { g = make(); geoCache.set(key, g); } return g; };

/** Chamfered box: flat faces plus a thin bevel that catches light. */
function chamferBox(w, h, d, b) {
  const x = w / 2, y = h / 2, z = d / 2; const pos = [], nor = [], idx = [];
  const quad = (a, b_, c, e, n) => { const i = pos.length / 3; for (const p of [a, b_, c, e]) pos.push(...p), nor.push(...n); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const X = x - b, Y = y - b, Z = z - b, k = Math.SQRT1_2, t = 1 / Math.sqrt(3);
  quad([x, -Y, Z], [x, -Y, -Z], [x, Y, -Z], [x, Y, Z], [1, 0, 0]); quad([-x, -Y, -Z], [-x, -Y, Z], [-x, Y, Z], [-x, Y, -Z], [-1, 0, 0]);
  quad([-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z], [0, 1, 0]); quad([-X, -y, -Z], [X, -y, -Z], [X, -y, Z], [-X, -y, Z], [0, -1, 0]);
  quad([-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z], [0, 0, 1]); quad([X, -Y, -z], [-X, -Y, -z], [-X, Y, -z], [X, Y, -z], [0, 0, -1]);
  const fix = (a, b_, c, e, n) => { const u = [b_[0] - a[0], b_[1] - a[1], b_[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const cx = u[1] * v[2] - u[2] * v[1], cy = u[2] * v[0] - u[0] * v[2], cz = u[0] * v[1] - u[1] * v[0]; if (cx * n[0] + cy * n[1] + cz * n[2] < 0) quad(e, c, b_, a, n); else quad(a, b_, c, e, n); };
  for (const sx of [1, -1]) for (const sy of [1, -1]) fix([sx * x, sy * Y, -Z], [sx * x, sy * Y, Z], [sx * X, sy * y, Z], [sx * X, sy * y, -Z], [sx * k, sy * k, 0]);
  for (const sx of [1, -1]) for (const sz of [1, -1]) fix([sx * x, -Y, sz * Z], [sx * x, Y, sz * Z], [sx * X, Y, sz * z], [sx * X, -Y, sz * z], [sx * k, 0, sz * k]);
  for (const sy of [1, -1]) for (const sz of [1, -1]) fix([-X, sy * y, sz * Z], [X, sy * y, sz * Z], [X, sy * Y, sz * z], [-X, sy * Y, sz * z], [0, sy * k, sz * k]);
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) { const i = pos.length / 3; const n = [sx * t, sy * t, sz * t]; const P = [[sx * x, sy * Y, sz * Z], [sx * X, sy * y, sz * Z], [sx * X, sy * Y, sz * z]]; for (const p of P) pos.push(...p), nor.push(...n); if (sx * sy * sz > 0) idx.push(i, i + 1, i + 2); else idx.push(i, i + 2, i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

/** Average normals across duplicated vertices, keeping hard creases. */
function smoothNormals(g, crease = 0.55) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal; const map = new Map(); const fn = []; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!map.has(k)) map.set(k, []); map.get(k).push(i); fn.push([n.getX(i), n.getY(i), n.getZ(i)]); }
  for (const l of map.values()) for (const i of l) { let x = 0, y = 0, z = 0; const a = fn[i]; for (const j of l) { const b = fn[j]; if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > crease) { x += b[0]; y += b[1]; z += b[2]; } } const m = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / m, y / m, z / m); }
}

export class Build {
  constructor(seed = 1) {
    this.p = []; this.n = []; this.c = []; this.d = []; this.i = []; this.cp = []; this.ci = []; this.count = 0; this.stack = [new THREE.Matrix4()]; this.r = rng(seed);
    this.style = { color: '#ffffff', rough: 0.85, metal: 0, glow: 0, pat: 0, solid: true, jitter: 0 };
  }
  get top() { return this.stack[this.stack.length - 1]; }
  /** Run fn inside a local transform: {at:[x,y,z], ry, rx, rz, s}. */
  at(t, fn) {
    const a = Array.isArray(t) ? { at: t } : t; const p = a.at || [0, 0, 0]; _e.set(a.rx || 0, a.ry || 0, a.rz || 0, 'YXZ'); const s = a.s ?? 1;
    _m.compose(_v.set(p[0], p[1], p[2]), _q.setFromEuler(_e), Array.isArray(s) ? _s.set(...s) : _s.set(s, s, s));
    this.stack.push(this.top.clone().multiply(_m)); try { fn(this); } finally { this.stack.pop(); } return this;
  }
  with(style, fn) { const o = this.style; this.style = { ...o, ...style }; try { fn(this); } finally { this.style = o; } return this; }
  /** World position of a local point under the current transform. */
  /** Ask for something real to grow here: `c` petals, or a leafy green one with `leafy`. */
  grow(x, y, z, s = 0.3, c = '#d8506a', leafy = false) { const p = this.world(x, y, z); (this.flora ||= []).push({ x: p.x, y: p.y, z: p.z, s, c, leafy }); }
  world(x = 0, y = 0, z = 0) { return new THREE.Vector3(x, y, z).applyMatrix4(this.top); }
  add(g, o = {}, colorFn) {
    const st = { ...this.style, ...o }; const p = o.at || [0, 0, 0]; _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); const s = o.s ?? 1;
    const m = this.top.clone().multiply(_m.compose(_v.set(p[0], p[1], p[2]), _q.setFromEuler(_e), Array.isArray(s) ? _s.set(...s) : _s.set(s, s, s)));
    const pos = g.attributes.position, nor = g.attributes.normal, base = this.count; _n.getNormalMatrix(m); const flip = m.determinant() < 0;
    let [r, gg, b] = rgb(st.color); if (st.jitter) { const k = 1 + (this.r() - 0.5) * st.jitter; r *= k; gg *= k; b *= k; }
    let pat = typeof st.pat === 'string' ? PAT[st.pat] : st.pat; let W = null; if (st.pat === 'window') { g.computeBoundingBox(); const q = g.boundingBox, x = q.max.x - q.min.x, y = q.max.y - q.min.y, z = q.max.z - q.min.z; /* a car is not a living room: solid glass, glass towers and church windows get their own look */ const deep = Math.min(x, z) > 0.9; pat = deep ? (y > 5 ? PAT.curtain : PAT.glass) : y > 4 ? (Math.max(x, z) > 7 ? PAT.curtain : PAT.lead) : pat; if (pat === PAT.window) { _v.set(0, 0, 0).applyMatrix4(m); W = { x: x >= z, a: x >= z ? q.min.x : q.min.z, w: Math.max(x, z, 1e-3), y: q.min.y, h: Math.max(y, 1e-3), k: (Math.abs(Math.round(_v.x * 7.3 + _v.y * 31.7 + _v.z * 13.1)) % 61) + (x * z >= 0 && Math.max(x, z) > 1.7 && y > 1.45 ? 64 : 0) }; } }
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i); let cr = r, cg = gg, cb = b; if (colorFn) { const k = colorFn(_v.x, _v.y, _v.z, i); if (typeof k === 'number') { cr *= k; cg *= k; cb *= k; } else { cr = k[0]; cg = k[1]; cb = k[2]; } }
      let d0 = st.rough, d1 = st.metal; if (W) { d0 = W.k + 0.02 + 0.96 * clamp(((W.x ? _v.x : _v.z) - W.a) / W.w); d1 = (_v.y - W.y) / W.h; }
      _v.applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(nor, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z); this.c.push(cr, cg, cb); this.d.push(d0, d1, st.glow, pat);
    }
    const ix = g.index; const tri = ix ? ix.count : pos.count; const get = ix ? (k) => ix.getX(k) : (k) => k;
    for (let k = 0; k < tri; k += 3) { const a = base + get(k), b1 = base + get(k + 1), c1 = base + get(k + 2); if (flip) this.i.push(a, c1, b1); else this.i.push(a, b1, c1); }
    if (st.solid && o.solid !== false) for (let k = 0; k < tri; k += 3) this.ci.push(base + get(k), base + get(k + 1), base + get(k + 2));
    this.count += pos.count; return this;
  }
  /** Invisible collider box. */
  block(w, h, d, at = [0, 0, 0], ry = 0) {
    const m = this.top.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(w, h, d)));
    const g = geo('unitbox', () => new THREE.BoxGeometry(1, 1, 1)); const base = this.cp.length / 3; const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { _v.fromBufferAttribute(pos, i).applyMatrix4(m); this.cp.push(_v.x, _v.y, _v.z); }
    for (let k = 0; k < g.index.count; k++) this.ci.push(-(base + g.index.getX(k)) - 1); return this;
  }
  // ── primitives (y is up; boxes sit on their base unless `mid`) ──
  box(w, h, d, o = {}) {
    const b = o.bevel ?? Math.min(0.02, w * 0.2, h * 0.2, d * 0.2); const g = b > 0.001 ? geo(`cb${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${b.toFixed(4)}`, () => chamferBox(w, h, d, b)) : geo(`bx${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)}`, () => new THREE.BoxGeometry(w, h, d));
    const at = o.at || [0, 0, 0]; if (o.mid) return this.add(g, { ...o, at }); if (o.rx || o.rz) { return this.at({ at, rx: o.rx, ry: o.ry, rz: o.rz }, () => this.add(g, { ...o, at: [0, h / 2, 0], rx: 0, ry: 0, rz: 0 })); }
    return this.add(g, { ...o, at: [at[0], at[1] + h / 2, at[2]] });
  }
  cyl(r0, r1, h, o = {}) { const n = o.seg || 16; const g = geo(`cy${r0},${r1},${h},${n},${o.open ? 1 : 0},${o.arc || 0}`, () => new THREE.CylinderGeometry(r1, r0, h, n, 1, !!o.open, 0, o.arc || TAU)); const at = o.at || [0, 0, 0]; if (o.mid) return this.add(g, { ...o, at }); if (o.rx || o.rz) return this.at({ at, rx: o.rx, ry: o.ry, rz: o.rz }, () => this.add(g, { ...o, at: [0, h / 2, 0], rx: 0, ry: 0, rz: 0 })); return this.add(g, { ...o, at: [at[0], at[1] + h / 2, at[2]] }); }
  ball(r, o = {}) { const g = geo(`sp${r},${o.seg || 16}`, () => new THREE.SphereGeometry(r, o.seg || 16, Math.ceil((o.seg || 16) * 0.7))); return this.add(g, o); }
  dome(r, o = {}) { const g = geo(`dm${r},${o.seg || 20}`, () => new THREE.SphereGeometry(r, o.seg || 20, 10, 0, TAU, 0, Math.PI / 2)); return this.add(g, o); }
  torus(R, r, o = {}) { const g = geo(`to${R},${r},${o.seg || 24},${o.arc || 0}`, () => new THREE.TorusGeometry(R, r, o.tube || 8, o.seg || 24, o.arc || TAU)); return this.add(g, o); }
  lathe(pts, o = {}) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), o.seg || 20), o); }
  /** Extrude a 2D outline [[x,y],…] by depth along z (centred). */
  prism(pts, depth, o = {}) { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); if (o.holes) for (const h of o.holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: 1, curveSegments: o.seg || 10 }); g.translate(0, 0, -depth / 2); return this.add(g, { ...o, bevel: undefined }); }
  /** Gable roof over w×d, ridge along x. */
  gable(w, h, d, o = {}) { const e = o.eave ?? 0.25; const t = o.t ?? 0.12; const hw = w / 2 + e, hd = d / 2 + e * 0.8; const sl = h / (d / 2); const yb = -e * 0.8 * sl; const g = new THREE.BufferGeometry(); const P = [], I = []; const q = (a, b, c, f) => { const i = P.length / 3; P.push(...a, ...b, ...c, ...f); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    for (const s of [1, -1]) { const A = [-hw, yb, s * hd], B = [hw, yb, s * hd], C = [hw, h, 0], D = [-hw, h, 0]; const u = (p) => [p[0], p[1] + t, p[2]]; if (s > 0) { q(u(A), u(B), u(C), u(D)); q(B, A, D, C); q(A, B, u(B), u(A)); q(B, C, u(C), u(B)); q(D, A, u(A), u(D)); } else { q(u(B), u(A), u(D), u(C)); q(A, B, C, D); q(B, A, u(A), u(B)); q(C, B, u(B), u(C)); q(A, D, u(D), u(A)); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals(); this.add(f, o);
    if (o.wall !== false) { this.with({ color: o.wall || this.style.color, pat: o.wallPat ?? this.style.pat }, () => { const tri = [[-d / 2, 0], [d / 2, 0], [0, h]]; for (const s of [1, -1]) this.prism(tri, 0.02, { at: [s * (w / 2 - 0.02), 0, 0], ry: Math.PI / 2 }); }); } return this; }
  /** Hip roof. */
  hip(w, h, d, o = {}) { const e = o.eave ?? 0.3; const hw = w / 2 + e, hd = d / 2 + e; const rx = Math.max(0, hw - hd) * (o.ridge ?? 1); const P = []; const T = (a, b, c) => P.push(...a, ...b, ...c); const A = [-hw, 0, hd], B = [hw, 0, hd], C = [hw, 0, -hd], D = [-hw, 0, -hd], E = [-rx, h, 0], F = [rx, h, 0]; T(A, B, F); T(A, F, E); T(C, D, E); T(C, E, F); T(B, C, F); T(D, A, E); T(A, D, C); T(A, C, B); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return this.add(g, o); }
  /** Tube along points [[x,y,z],…] with a radius or radius function of t. */
  tube(pts, r, o = {}) {
    const n = o.steps || Math.max(6, pts.length * 5), sides = o.seg || 8; const P = [], N = [], I = []; const fr = typeof r === 'function' ? r : () => r; let up = new THREE.Vector3(0, 1, 0); const prev = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const t = i / n; const a = spline(pts, t, o.closed), b = spline(pts, Math.min(1, t + 0.01), o.closed), c = spline(pts, Math.max(0, t - 0.01), o.closed); const T = new THREE.Vector3(b[0] - c[0], b[1] - c[1], b[2] - c[2]).normalize();
      if (i === 0) up = Math.abs(T.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); else up = prev.clone(); const S = new THREE.Vector3().crossVectors(T, up).normalize(); const U = new THREE.Vector3().crossVectors(S, T).normalize(); prev.copy(U); const R = fr(t);
      for (let k = 0; k <= sides; k++) { const an = (k / sides) * TAU, cs = Math.cos(an), sn = Math.sin(an); const nx = S.x * cs + U.x * sn, ny = S.y * cs + U.y * sn, nz = S.z * cs + U.z * sn; P.push(a[0] + nx * R, a[1] + ny * R, a[2] + nz * R); N.push(nx, ny, nz); if (i < n && k < sides) { const q0 = i * (sides + 1) + k, q1 = q0 + sides + 1; I.push(q0, q0 + 1, q1, q0 + 1, q1 + 1, q1); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return this.add(g, o);
  }
  /** Straight beam between two points. */
  beam(a, b, w, h = w, o = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const L = A.distanceTo(B); const dir = B.clone().sub(A).normalize(); const ry = Math.atan2(dir.x, dir.z), rx = -Math.asin(dir.y); return this.at({ at: [(A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2], ry, rx }, () => this.box(w, h, L, { ...o, mid: true })); }
  /** Arched opening frame (outline of an arch-shaped solid). */
  archShape(w, h, r = w / 2, n = 10, kind = 'round') { const pts = [[-w / 2, 0], [-w / 2, h - r]]; for (let i = 1; i < n; i++) { const a = Math.PI - (i / n) * Math.PI; if (kind === 'moor') { const k = 1.12; pts.push([Math.cos(a) * (w / 2) * k * (1 - 0.1 * Math.sin(a)), h - r + Math.sin(a) * r * 1.18]); } else if (kind === 'gothic') { const t = i / n; const s = t < 0.5 ? t * 2 : 2 - t * 2; pts.push([(t < 0.5 ? -1 : 1) * (w / 2) * (1 - s * s * 0.999), h - r + Math.sin((s * Math.PI) / 2) * r * 1.5]); } else pts.push([Math.cos(a) * (w / 2), h - r + Math.sin(a) * r]); } pts.push([w / 2, h - r], [w / 2, 0]); return pts; }
  /** Lumpy rock from a displaced icosphere. */
  rock(r, o = {}) { const seed = o.seed ?? Math.floor(this.r() * 1e6); const g = new THREE.IcosahedronGeometry(1, o.detail ?? 5); const p = g.attributes.position; const rr = rng(seed); const cut = Array.from({ length: o.cuts ?? 9 }, () => { const v = new THREE.Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize(); return [v, 0.62 + rr() * 0.3]; });
    for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); for (const [c, d] of cut) { const k = _v.dot(c); if (k > d) _v.addScaledVector(c, (d - k) * 0.92); } const nz = fbm(_v.x * 1.7 + seed * 0.13, _v.y * 1.7 + _v.z * 1.3, 3); _v.multiplyScalar(1 + nz * (o.bump ?? 0.16)); p.setXYZ(i, _v.x, _v.y, _v.z); } smoothNormals(g); return this.add(g, { pat: 'rock', color: '#8a8478', rough: 0.95, ...o, s: Array.isArray(r) ? r : [r, r, r] }); }
  /** Free quad/triangle soup with computed normals. */
  tris(P, o = {}) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (o.smooth) smoothNormals(g, o.crease ?? 0.3); else g.computeVertexNormals(); return this.add(g, o, o.tint); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aData', new THREE.Float32BufferAttribute(this.d, 4)); g.setIndex(this.i); return g; }
  mesh({ double = false, cast = true, receive = true } = {}) { const g = this.geometry(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, double ? solid2() : solid()); m.castShadow = cast; m.receiveShadow = receive; return m; }
  /** Triangles for the collision world, world space. */
  colliderInto(arr) { for (const k of this.ci) { if (k >= 0) arr.push(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]); else { const j = -k - 1; arr.push(this.cp[j * 3], this.cp[j * 3 + 1], this.cp[j * 3 + 2]); } } }
}
