// Sculpting with distance fields: blend primitives, extract a smooth mesh with
// surface nets, and weight every vertex to the bones its primitives belong to.
const len = Math.hypot, max = Math.max, min = Math.min, abs = Math.abs;

const RAW = {
  /** Capsule between a and b with radii ra → rb. */
  cap: (a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; const l2 = bx * bx + by * by + bz * bz || 1e-9; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2]; const t = max(0, min(1, (px * bx + py * by + pz * bz) / l2)); return len(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t); }; },
  /** Ellipsoid, optionally rotated about x (rx) or y/z. */
  ell: (c, r, rx = 0, rz = 0, ry = 0) => { const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), cy = Math.cos(ry), sy = Math.sin(ry); const m = min(...r); return (x, y, z) => { let px = x - c[0], py = y - c[1], pz = z - c[2]; if (ry) { const q = px * cy - pz * sy; pz = px * sy + pz * cy; px = q; } if (rz) { const q = px * cz + py * sz; py = -px * sz + py * cz; px = q; } if (rx) { const q = py * cx + pz * sx; pz = -py * sx + pz * cx; py = q; } const k0 = len(px / r[0], py / r[1], pz / r[2]), k1 = len(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2])); return k0 < 1e-6 ? -m : (k0 * (k0 - 1)) / k1; }; },
  /** Rounded box. */
  box: (c, h, r = 0.02, rx = 0, rz = 0, ry = 0) => { const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), cy = Math.cos(ry), sy = Math.sin(ry); return (x, y, z) => { let px = x - c[0], py = y - c[1], pz = z - c[2]; if (ry) { const q = px * cy - pz * sy; pz = px * sy + pz * cy; px = q; } if (rz) { const q = px * cz + py * sz; py = -px * sz + py * cz; px = q; } if (rx) { const q = py * cx + pz * sx; pz = -py * sx + pz * cx; py = q; } const dx = abs(px) - h[0] + r, dy = abs(py) - h[1] + r, dz = abs(pz) - h[2] + r; return len(max(dx, 0), max(dy, 0), max(dz, 0)) + min(max(dx, dy, dz), 0) - r; }; },
  /** Upright elliptical cone frustum (skirts, coats). */
  cone: (y0, y1, r0, r1, sq = 1, cx = 0, cz = 0) => (x, y, z) => { const t = max(0, min(1, (y - y0) / (y1 - y0))); const r = r0 + (r1 - r0) * t; const d = len(x - cx, (z - cz) / sq) - r; const dy = max(min(y0, y1) - y, y - max(y0, y1)); return max(d * 0.92, dy); },
  torus: (c, R, r, sq = 1, rx = 0) => { const cs = Math.cos(rx), sn = Math.sin(rx); return (x, y, z) => { let px = x - c[0], py = y - c[1], pz = z - c[2]; if (rx) { const q = py * cs + pz * sn; pz = -py * sn + pz * cs; py = q; } return len(len(px, pz / sq) - R, py) - r; }; },
};

const cube = (c, r) => [[c[0] - r, c[1] - r, c[2] - r], [c[0] + r, c[1] + r, c[2] + r]];
/** Every primitive carries its own bounds so sampling can skip empty space. */
const BB = {
  cap: (a, b, ra, rb = ra) => { const r = max(ra, rb); return [[0, 1, 2].map((i) => min(a[i], b[i]) - r), [0, 1, 2].map((i) => max(a[i], b[i]) + r)]; },
  ell: (c, r, rx, rz, ry) => rx || rz || ry ? cube(c, max(...r)) : [[c[0] - r[0], c[1] - r[1], c[2] - r[2]], [c[0] + r[0], c[1] + r[1], c[2] + r[2]]],
  box: (c, h, r, rx, rz, ry) => rx || rz || ry ? cube(c, len(...h)) : [[c[0] - h[0], c[1] - h[1], c[2] - h[2]], [c[0] + h[0], c[1] + h[1], c[2] + h[2]]],
  cone: (y0, y1, r0, r1, sq = 1, cx = 0, cz = 0) => { const r = max(r0, r1), q = max(1, sq) * r; return [[cx - r, min(y0, y1), cz - q], [cx + r, max(y0, y1), cz + q]]; },
  torus: (c, R, r, sq = 1) => cube(c, (R + r) * max(1, sq)),
};
export const P = Object.fromEntries(Object.entries(RAW).map(([k, fn]) => [k, (...a) => { const f = fn(...a); f.bb = BB[k](...a); return f; }]));
export const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };

const evalParts = (parts, k0, x, y, z) => { let d = 1e3; for (let i = 0; i < parts.length; i++) { const p = parts[i]; const e = p.f(x, y, z); if (p.cut) { const k = p.k ?? 0.01; const h = max(k - abs(-e - d), 0) / k; d = max(d, -e) + h * h * k * 0.25; } else { const k = p.k ?? k0; if (k <= 0) d = min(d, e); else { const h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * 0.25; } } } return d; };
/**
 * parts: [{f, bone, k?, cut?}] blended in order with smooth radius k; `cut`
 * subtracts. `shape(d, x, y, z)` post-processes (hems, openings, pockets).
 */
export function blend(parts, k0 = 0.03, shape = null) {
  const F = (x, y, z) => { const d = evalParts(parts, k0, x, y, z); return shape ? shape(d, x, y, z) : d; };
  // the same field with only the parts that can matter near a point
  F.near = (x, y, z, r) => { let d = 1e3; const e = parts.map((p) => { const v = p.f(x, y, z); if (!p.cut && v < d) d = v; return v; }); const keep = parts.filter((p, i) => p.cut ? e[i] < r * 1.6 + 0.05 : e[i] < d + r * 3.2 + (p.k ?? k0) + 0.02); return (a, b, c) => { const v = evalParts(keep, k0, a, b, c); return shape ? shape(v, a, b, c) : v; }; };
  return F;
}

/** Naive surface nets over a box; returns {pos, nor, idx}. */
export function surface(field, lo, hi, cell) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1; const V = new Float32Array(nx * ny * nz); const sxy = nx * ny; const id = (i, j, k) => (k * ny + j) * nx + i;
  const B = 5, bx = Math.ceil(nx / B), by = Math.ceil(ny / B), bz = Math.ceil(nz / B); const R = cell * B * 0.87; const blocks = new Array(bx * by * bz);
  for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
    const X = lo[0] + (i + 0.5) * B * cell, Y = lo[1] + (j + 0.5) * B * cell, Z = lo[2] + (k + 0.5) * B * cell; const c = field(X, Y, Z); const far = abs(c) > R * 1.7 + 0.012; const f = far ? null : field.near ? field.near(X, Y, Z, R) : field; blocks[(k * by + j) * bx + i] = f;
    const x1 = min(nx, (i + 1) * B), y1 = min(ny, (j + 1) * B), z1 = min(nz, (k + 1) * B); for (let q = k * B; q < z1; q++) for (let b = j * B; b < y1; b++) for (let a = i * B; a < x1; a++) V[id(a, b, q)] = far ? c : f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + q * cell);
  }
  const vi = new Int32Array(nx * ny * nz).fill(-1); const pos = [], nor = [], idx = []; const E = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7]; const g = new Float32Array(8); const O = [0, 1, nx, nx + 1, sxy, sxy + 1, sxy + nx, sxy + nx + 1];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const at = id(i, j, k); let m = 0; for (let c = 0; c < 8; c++) if (V[at + O[c]] < 0) m |= 1 << c; if (m === 0 || m === 255) continue; for (let c = 0; c < 8; c++) g[c] = V[at + O[c]];
    let sx = 0, sy = 0, sz = 0, n = 0; for (let q = 0; q < 24; q += 2) { const a = E[q], b = E[q + 1]; const va = g[a], vb = g[b]; if (va < 0 === vb < 0) continue; const t = va / (va - vb); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; n++; }
    let x = lo[0] + (i + sx / n) * cell, y = lo[1] + (j + sy / n) * cell, z = lo[2] + (k + sz / n) * cell; const F = blocks[(((k / B) | 0) * by + ((j / B) | 0)) * bx + ((i / B) | 0)] || field; const e = cell * 0.4; const f0 = F(x + e, y - e, z - e), f1 = F(x - e, y - e, z + e), f2 = F(x - e, y + e, z - e), f3 = F(x + e, y + e, z + e); let gx = f0 - f1 - f2 + f3, gy = -f0 - f1 + f2 + f3, gz = -f0 + f1 - f2 + f3; const l = len(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const d = max(-cell * 0.5, min(cell * 0.5, (f0 + f1 + f2 + f3) * 0.25)); x -= gx * d * 0.8; y -= gy * d * 0.8; z -= gz * d * 0.8; vi[at] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const at = id(i, j, k); const s = V[at] < 0; if (s !== V[at + 1] < 0) quad(vi[at - nx - sxy], vi[at - sxy], vi[at], vi[at - nx], s); if (s !== V[at + nx] < 0) quad(vi[at - 1 - sxy], vi[at - 1], vi[at], vi[at - sxy], s); if (s !== V[at + sxy] < 0) quad(vi[at - 1 - nx], vi[at - nx], vi[at], vi[at - 1], s); }
  return { pos, nor, idx };
}

/** Bone weights (top 4) from how close each primitive is. */
export function weigh(pos, parts, soft = 0.022) {
  const n = pos.length / 3, I = new Uint16Array(n * 4), W = new Float32Array(n * 4); const acc = new Map(); parts = parts.filter((p) => !p.cut && p.bone !== undefined);
  for (let v = 0; v < n; v++) { acc.clear(); const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; for (const p of parts) { const w = Math.exp(-max(0, p.f(x, y, z)) / (p.soft ?? soft)); if (w > (acc.get(p.bone) || 0)) acc.set(p.bone, w); } const l = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4); const s = l.reduce((a, b) => a + b[1], 0) || 1; l.forEach(([b, w], i) => { I[v * 4 + i] = b; W[v * 4 + i] = w / s; }); }
  return { I, W };
}
