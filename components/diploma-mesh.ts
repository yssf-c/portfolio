/**
 * A fixed Delaunay triangulation of a diploma sheet, in the sheet's own pixels.
 * The desk in components/diplomas.tsx cuts a sheet along it and builds the
 * sheet back up from the pieces.
 */

export type Point = [number, number];
export type Triangle = {
  points: [Point, Point, Point];
  centroid: Point;
  /** The triangle's bounding box, rounded out to whole pixels. */
  box: { x: number; y: number; w: number; h: number };
};

/** A seeded generator, so the mesh is the same on the server and in every browser. */
function seeded(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function circumcircle([a, b, c]: Point[]) {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  const a2 = a[0] ** 2 + a[1] ** 2;
  const b2 = b[0] ** 2 + b[1] ** 2;
  const c2 = c[0] ** 2 + c[1] ** 2;
  const x = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d;
  const y = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d;
  return { x, y, r2: (a[0] - x) ** 2 + (a[1] - y) ** 2 };
}

/** Bowyer–Watson over a handful of points: plenty fast at this size. */
function delaunay(points: Point[]): [number, number, number][] {
  const span = 1e5;
  const all: Point[] = [...points, [-span, -span], [span * 2, -span], [0, span * 2]];
  const s = points.length;
  let tris = [{ v: [s, s + 1, s + 2] as [number, number, number], c: circumcircle([all[s], all[s + 1], all[s + 2]]) }];

  points.forEach((p, i) => {
    const bad = tris.filter((t) => (p[0] - t.c.x) ** 2 + (p[1] - t.c.y) ** 2 < t.c.r2);
    const edges = new Map<string, [number, number]>();
    for (const t of bad) {
      for (const [u, v] of [[t.v[0], t.v[1]], [t.v[1], t.v[2]], [t.v[2], t.v[0]]]) {
        const key = u < v ? `${u}:${v}` : `${v}:${u}`;
        if (edges.has(key)) edges.delete(key);
        else edges.set(key, [u, v]);
      }
    }
    tris = tris.filter((t) => !bad.includes(t));
    for (const [u, v] of edges.values()) {
      const vertices: [number, number, number] = [u, v, i];
      tris.push({ v: vertices, c: circumcircle(vertices.map((k) => all[k])) });
    }
  });

  return tris.filter((t) => t.v.every((k) => k < s)).map((t) => t.v);
}

export function meshFor(width: number, height: number): Triangle[] {
  const random = seeded(29);
  const points: Point[] = [];
  const cols = 6;
  const rows = 4;
  // The edges, so the pieces tile the sheet to its corners.
  for (let c = 0; c <= cols; c++) {
    const x = (width * c) / cols + (c > 0 && c < cols ? (random() - 0.5) * 40 : 0);
    points.push([x, 0], [x, height]);
  }
  for (let r = 1; r < rows; r++) {
    const y = (height * r) / rows + (random() - 0.5) * 34;
    points.push([0, y], [width, y]);
  }
  // A jittered scatter inside.
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      points.push([
        (width * (c + 1 + (random() - 0.5) * 0.62)) / cols,
        (height * (r + 1 + (random() - 0.5) * 0.62)) / rows,
      ]);
    }
  }

  return delaunay(points).map((v) => {
    const tri = v.map((k) => points[k]) as [Point, Point, Point];
    // One winding for every triangle, so a path made of several never cancels itself out where two overlap.
    const cross = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]);
    if (cross < 0) [tri[1], tri[2]] = [tri[2], tri[1]];
    const xs = tri.map((p) => p[0]);
    const ys = tri.map((p) => p[1]);
    const x = Math.floor(Math.min(...xs)) - 1;
    const y = Math.floor(Math.min(...ys)) - 1;
    return {
      points: tri,
      centroid: [(xs[0] + xs[1] + xs[2]) / 3, (ys[0] + ys[1] + ys[2]) / 3],
      box: { x, y, w: Math.ceil(Math.max(...xs)) + 1 - x, h: Math.ceil(Math.max(...ys)) + 1 - y },
    };
  });
}

/** The triangle's corners pushed out from its centre, so neighbours overlap instead of showing a hairline. */
export function grown(tri: Triangle, by = 0.9): Point[] {
  return tri.points.map(([x, y]) => {
    const dx = x - tri.centroid[0];
    const dy = y - tri.centroid[1];
    const length = Math.hypot(dx, dy) || 1;
    return [x + (dx / length) * by, y + (dy / length) * by];
  });
}

/**
 * The triangle as a path command, shrunk towards its centre by `scale` and
 * turned by `angle` degrees about it, for a clip-path made of many.
 */
export function trianglePath(tri: Triangle, scale: number, angle = 0, by = 0.9): string {
  const [cx, cy] = tri.centroid;
  const a = (angle * Math.PI) / 180;
  const cos = Math.cos(a) * scale;
  const sin = Math.sin(a) * scale;
  const [p, q, r] = grown(tri, by).map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    return `${(cx + dx * cos - dy * sin).toFixed(1)} ${(cy + dx * sin + dy * cos).toFixed(1)}`;
  });
  return `M${p}L${q}L${r}Z`;
}
