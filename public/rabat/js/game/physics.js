// Static world = terrain heights + one triangle BVH. Characters are floating
// capsules: they hover a step above the floor and ride a ground probe, so stairs
// and kerbs are smooth and walls are still walls.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const _r = new THREE.Ray(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _seg = new THREE.Line3(), _box = new THREE.Box3(), _t = new THREE.Vector3(), _c = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
export const STEP = 0.42;

export class Phys {
  constructor() { this.tris = []; this.bvh = null; this.terrain = null; this.pillars = []; this.walls = []; }
  add(build) { build.colliderInto(this.tris); }
  bake() { if (!this.tris.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.tris), 3)); this.bvh = new MeshBVH(g, { maxLeafTris: 8 }); this.geo = g; this.tris = []; }
  ray(o, d, far = 100) { let best = null; _r.origin.copy(o); _r.direction.copy(d); if (this.bvh) { const h = this.bvh.raycastFirst(_r, THREE.DoubleSide); if (h && h.distance <= far) best = { d: h.distance, p: h.point.clone(), n: h.face.normal.clone() }; if (best && best.n.dot(d) > 0) best.n.negate(); }
    if (this.terrain) { const lim = best ? best.d : far; let pt = 0, t = 0; for (let i = 0; i < 60 && t < lim; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; const h = y - this.terrain.at(x, z); if (h < 0) { let a = pt, b = t; for (let k = 0; k < 8; k++) { const m = (a + b) / 2; if (o.y + d.y * m - this.terrain.at(o.x + d.x * m, o.z + d.z * m) < 0) b = m; else a = m; } if (b < lim) best = { d: b, p: new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b), n: this.terrain.normal(o.x + d.x * b, o.z + d.z * b), terrain: true }; break; } pt = t; t += Math.max(0.12, h * 0.5); } }
    return best; }
  /** Highest walkable floor under (x,z), looking down from y+up. */
  ground(x, y, z, up = 0.75, down = 60) { let h = -1e9, n = null, ter = false; if (this.terrain) { const g = this.terrain.at(x, z); if (g <= y + up + 0.5) { h = g; ter = true; } } if (this.bvh) { _r.origin.set(x, y + up, z); _r.direction.copy(DOWN); const q = this.bvh.raycastFirst(_r, THREE.DoubleSide); if (q && q.distance < up + down && q.point.y > h) { h = q.point.y; n = q.face.normal; ter = false; } } if (ter) n = this.terrain.normal(x, z, _t); return { y: h, ny: n ? Math.abs(n.y) : 1, nx: n ? n.x * Math.sign(n.y || 1) : 0, nz: n ? n.z * Math.sign(n.y || 1) : 0, terrain: ter }; }
  /** Push a capsule out of everything; returns the total push. */
  resolve(p, r = 0.27, h = 1.6, step = STEP) {
    _c.copy(p); if (this.bvh) for (let it = 0; it < 3; it++) { _seg.start.set(p.x, p.y + step + r, p.z); _seg.end.set(p.x, p.y + h - r, p.z); _box.makeEmpty().expandByPoint(_seg.start).expandByPoint(_seg.end).expandByScalar(r); let hit = false; this.bvh.shapecast({ intersectsBounds: (b) => b.intersectsBox(_box), intersectsTriangle: (tri) => { const d = tri.closestPointToSegment(_seg, _a, _b); if (d < r) { hit = true; _v.subVectors(_b, _a); const l = _v.length(); if (l < 1e-5) tri.getNormal(_v); else _v.multiplyScalar(1 / l); const k = r - d; if (_v.y > 0.25) { _v.y = 0; const m = Math.hypot(_v.x, _v.z); if (m < 0.2) return; _v.multiplyScalar(1 / m); } _seg.start.addScaledVector(_v, k); _seg.end.addScaledVector(_v, k); p.addScaledVector(_v, k); } } }); if (!hit) break; }
    for (const q of this.pillars) { if (q.off || p.y > q.y + q.h || p.y + h < q.y) continue; const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), m = q.r + r; if (d < m && d > 1e-4) { p.x += (dx / d) * (m - d); p.z += (dz / d) * (m - d); } }
    return _v.subVectors(p, _c);
  }
  pillar(x, z, r, y = -50, h = 100) { const q = { x, y, z, r, h, off: false }; this.pillars.push(q); return q; }
  dispose() { this.geo?.dispose(); this.bvh = null; this.pillars.length = 0; }
}
