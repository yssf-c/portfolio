// ═══════════════════════════════════════════════
// EDGE FLIPS — the Graph Lab whiteboard (Chapter 6,
// Week 4). A point set, a bad triangulation of it, and
// one move: flip an inner edge (the diagonal of a convex
// quadrilateral becomes the other diagonal). The goal is
// to make the smallest angle as large as it can be; the
// Delaunay triangulation is the one that does, and
// Lawson's flips (flip any edge whose opposite corner
// sits inside the other triangle's circumcircle) always
// reach it. Pure maths, no DOM.
//
// A triangulation is an array of triangles [a, b, c] (point indices).
// Edge keys are 'a-b' with a < b.
//
// API
//   PUZZLE                        { pts, tris } the whiteboard's start
//   edgeKey(a, b) · edgeMap(tris) · innerEdges(tris)
//   canFlip(pts, tris, key)       the two triangles make a convex quad
//   flip(pts, tris, key)          → new tris | null
//   angles(pts, tri) · minAngle(pts, tris)   degrees
//   illegal(pts, tris, key)       Lawson's test (in-circle)
//   lawson(pts, tris)             → { tris, flips: [key…] } (the Delaunay)
//   best(pts, tris)               the largest possible smallest angle
//   solved(pts, tris, target)
//   skinniest(pts, tris)          → index of the triangle with the smallest angle
//   budget(puzzle)                flips allowed before the board is wiped
// ═══════════════════════════════════════════════

export const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const keyPts = (key) => key.split('-').map(Number);

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** key → [triangle index…] */
export function edgeMap(tris) {
  const m = new Map();
  tris.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const key = edgeKey(t[k], t[(k + 1) % 3]);
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(i);
    }
  });
  return m;
}

/** Edges shared by two triangles (the only ones that can flip), sorted. */
export function innerEdges(tris) {
  return [...edgeMap(tris)].filter(([, v]) => v.length === 2).map(([k]) => k).sort();
}

function quad(tris, key) {
  const m = edgeMap(tris).get(key);
  if (!m || m.length !== 2) return null;
  const [a, b] = keyPts(key);
  const c = tris[m[0]].find((v) => v !== a && v !== b);
  const d = tris[m[1]].find((v) => v !== a && v !== b);
  return { a, b, c, d, t: m };
}

/** a-b's two triangles form a strictly convex quad (so c-d lies inside it). */
export function canFlip(pts, tris, key) {
  const q = quad(tris, key);
  if (!q) return false;
  const [A, B, C, D] = [pts[q.a], pts[q.b], pts[q.c], pts[q.d]];
  const s1 = cross(C, D, A), s2 = cross(C, D, B);
  const s3 = cross(A, B, C), s4 = cross(A, B, D);
  return s1 * s2 < 0 && s3 * s4 < 0;
}

/** Replace a-b by c-d. → new triangle list, or null if the quad isn't convex. */
export function flip(pts, tris, key) {
  if (!canFlip(pts, tris, key)) return null;
  const q = quad(tris, key);
  const out = tris.filter((_, i) => !q.t.includes(i));
  out.push([q.c, q.d, q.a], [q.c, q.d, q.b]);
  return out;
}

const deg = (r) => (r * 180) / Math.PI;
function angleAt(p, a, b) {
  const v1 = [a[0] - p[0], a[1] - p[1]], v2 = [b[0] - p[0], b[1] - p[1]];
  const dot = v1[0] * v2[0] + v1[1] * v2[1];
  const n = Math.hypot(...v1) * Math.hypot(...v2);
  return deg(Math.acos(Math.max(-1, Math.min(1, dot / n))));
}
export function angles(pts, t) {
  const [a, b, c] = t.map((i) => pts[i]);
  return [angleAt(a, b, c), angleAt(b, c, a), angleAt(c, a, b)];
}
export function minAngle(pts, tris) {
  let m = 180;
  for (const t of tris) m = Math.min(m, ...angles(pts, t));
  return m;
}
export function skinniest(pts, tris) {
  let best = 0, m = 181;
  tris.forEach((t, i) => { const a = Math.min(...angles(pts, t)); if (a < m) { m = a; best = i; } });
  return best;
}

/** d strictly inside the circumcircle of triangle (a, b, c). */
function inCircle(A, B, C, D) {
  const ax = A[0] - D[0], ay = A[1] - D[1];
  const bx = B[0] - D[0], by = B[1] - D[1];
  const cx = C[0] - D[0], cy = C[1] - D[1];
  const det = (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay);
  return cross(A, B, C) > 0 ? det > 1e-9 : det < -1e-9;
}
/** Lawson: the edge is illegal if the far corner sits inside the other circumcircle. */
export function illegal(pts, tris, key) {
  const q = quad(tris, key);
  if (!q || !canFlip(pts, tris, key)) return false;
  return inCircle(pts[q.a], pts[q.b], pts[q.c], pts[q.d]);
}

/** Flip illegal edges until none is left: the Delaunay triangulation. */
export function lawson(pts, tris) {
  let cur = tris.map((t) => t.slice());
  const flips = [];
  for (let guard = 0; guard < 200; guard++) {
    const k = innerEdges(cur).find((e) => illegal(pts, cur, e));
    if (!k) break;
    cur = flip(pts, cur, k);
    flips.push(k);
  }
  return { tris: cur, flips };
}

export const best = (pts, tris) => minAngle(pts, lawson(pts, tris).tris);
export const solved = (pts, tris, target) => minAngle(pts, tris) >= target - 1e-6;

// ── The whiteboard: a hull fan from the left-most point, then each inner
// point split into the triangle that holds it. Every flip is honest maths. ──
const PTS = [
  [12, 58], [44, 14], [98, 10], [146, 36], [140, 96], [84, 110], [26, 102], // the hull
  [70, 56], [104, 64], // inside
];
function contains(pts, t, p) {
  const [a, b, c] = t.map((i) => pts[i]);
  const s1 = cross(a, b, p), s2 = cross(b, c, p), s3 = cross(c, a, p);
  return (s1 > 0 && s2 > 0 && s3 > 0) || (s1 < 0 && s2 < 0 && s3 < 0);
}
function startTris(pts) {
  const hull = [0, 1, 2, 3, 4, 5, 6];
  let tris = [];
  for (let i = 1; i < hull.length - 1; i++) tris.push([hull[0], hull[i], hull[i + 1]]);
  for (let p = hull.length; p < pts.length; p++) {
    const k = tris.findIndex((t) => contains(pts, t, pts[p]));
    const [a, b, c] = tris[k];
    tris = tris.filter((_, i) => i !== k).concat([[a, b, p], [b, c, p], [c, a, p]]);
  }
  return tris;
}
export const PUZZLE = Object.freeze({ pts: PTS, tris: startTris(PTS) });

/** Flips allowed before the board gets wiped (a fail): generous, never a wall. */
export function budget(puzzle = PUZZLE) {
  return lawson(puzzle.pts, puzzle.tris).flips.length * 2 + 6;
}
