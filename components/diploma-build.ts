/**
 * The choreography of the diploma desk (components/diplomas.tsx): when each
 * piece of the triangulation moves, and one frame loop that moves them all.
 * Run outside React, so fifty pieces, three clip-paths and the gold lines
 * stay on one clock and cost one style write each per frame.
 */

import { meshFor, trianglePath, type Point, type Triangle } from "@/components/diploma-mesh";

/* ---------------------------------------------------------------------------
   The sheet and its two places on the desk
   ------------------------------------------------------------------------- */
export const W = 880;
export const H = (W * 472) / 615;
/** Each sheet turns about a point low on its middle, as paper does when nudged. */
export const ORIGIN: Point = [W * 0.5, H * 0.7];

export type Pose = { x: number; y: number; rotate: number; scale: number };
export const FRONT: Pose = { x: 0, y: 0, rotate: -0.5, scale: 1 };
export const BACK: Pose = { x: 64, y: -62, rotate: 2.6, scale: 0.93 };

export const poseTransform = (p: Pose) =>
  `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${p.rotate.toFixed(3)}deg) scale(${p.scale.toFixed(4)})`;

/** Where a point of the sheet lands on the desk when the sheet lies in `pose` (as CSS draws it). */
function place([x, y]: Point, pose: Pose): Point {
  const a = (pose.rotate * Math.PI) / 180;
  const dx = (x - ORIGIN[0]) * pose.scale;
  const dy = (y - ORIGIN[1]) * pose.scale;
  return [ORIGIN[0] + pose.x + dx * Math.cos(a) - dy * Math.sin(a), ORIGIN[1] + pose.y + dx * Math.sin(a) + dy * Math.cos(a)];
}

/* ---------------------------------------------------------------------------
   The mesh, and what each piece knows about its neighbours
   ------------------------------------------------------------------------- */
export const MESH: Triangle[] = meshFor(W, H);
const N = MESH.length;

export const PERIMETER = MESH.map(({ points: [a, b, c] }) =>
  Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(a[0] - c[0], a[1] - c[1]),
);

const vertexKey = (p: Point) => `${p[0].toFixed(3)}:${p[1].toFixed(3)}`;
const vertexMap = new Map<string, { point: Point; tris: number[] }>();
MESH.forEach((tri, i) =>
  tri.points.forEach((point) => {
    const entry = vertexMap.get(vertexKey(point)) ?? { point, tris: [] };
    entry.tris.push(i);
    vertexMap.set(vertexKey(point), entry);
  }),
);
export const VERTICES = [...vertexMap.values()];

/** 0 to 1 for each triangle, nearest first. */
function rank(distance: (t: Triangle) => number) {
  const order = MESH.map((t, i) => [distance(t), i] as const).sort((a, b) => a[0] - b[0]);
  const ranks: number[] = [];
  order.forEach(([, i], position) => (ranks[i] = position / (N - 1)));
  return ranks;
}
const FROM_MIDDLE = rank((t) => Math.hypot(t.centroid[0] - W / 2, (t.centroid[1] - H / 2) * 1.3));
/** The top right corner is the part of the sheet beneath that shows, so the swap starts there. */
const FROM_CORNER = rank((t) => Math.hypot(t.centroid[0] - W, t.centroid[1] * 1.15));

/** A fixed scatter per piece, so every build moves the same way. */
const SCATTER = MESH.map((_, i) => {
  const r = (n: number) => (Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1;
  return { spin: r(1) * 6, tilt: r(2) * 14, lift: 10 + Math.abs(r(3)) * 16, drift: r(4) * 8, twirl: r(5) * 40 };
});

/** Separating-axis test: do two triangles overlap by more than a hair? */
function overlaps(a: Point[], b: Point[]) {
  for (const poly of [a, b]) {
    for (let i = 0; i < 3; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % 3];
      const length = Math.hypot(y2 - y1, x1 - x2) || 1;
      const nx = (y2 - y1) / length;
      const ny = (x1 - x2) / length;
      const project = (p: Point[]) => p.map(([x, y]) => x * nx + y * ny);
      const pa = project(a);
      const pb = project(b);
      if (Math.max(...pa) <= Math.min(...pb) + 1.5 || Math.max(...pb) <= Math.min(...pa) + 1.5) return false;
    }
  }
  return true;
}

/** For each piece of the sheet beneath, the pieces of the sheet on top that lie over it. */
const COVERED_BY = MESH.map((under) => {
  const below = under.points.map((p) => place(p, BACK));
  return MESH.flatMap((over, j) => (overlaps(below, over.points.map((p) => place(p, FRONT))) ? [j] : []));
});

/* ---------------------------------------------------------------------------
   Easing
   ------------------------------------------------------------------------- */
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (u: number, a: number, b: number) => 3 * a * (1 - u) ** 2 * u + 3 * b * (1 - u) * u ** 2 + u ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid, x1, x2) < x) lo = mid;
      else hi = mid;
    }
    return at((lo + hi) / 2, y1, y2);
  };
}
/** Settling in: fast, then a long soft finish. */
const SETTLE = bezier(0.16, 1, 0.3, 1);
/** Picked up, carried, put down. */
const CARRY = bezier(0.62, 0, 0.18, 1);
/** Holding, then going. */
const COLLAPSE = bezier(0.55, 0, 0.85, 0.35);
const OUT = (t: number) => 1 - (1 - t) ** 3;

/* ---------------------------------------------------------------------------
   The two schedules, in seconds from the start of a build
   ------------------------------------------------------------------------- */
export type BuildKind = "assemble" | "swap";
type Plan = {
  kind: BuildKind;
  end: number;
  /** Swap: when the piece leaves the sheet beneath. Assemble: when it starts to fall into place. */
  lift: number[];
  flight: number;
  /** Swap: when the sheet on top starts to come apart there. */
  dissolve: number[];
  dissolveFor: number;
  /** Swap: when the outgoing sheet starts to re-form there, at the back. */
  grow: number[];
  growFor: number;
  seamIn: number[];
  seamOut: number[];
  vertexIn: number[];
  vertexOut: number[];
  shadow: [number, number];
  outgoingShadow: [number, number];
};

const SEAM_DRAW = 0.45;
const SEAM_FADE = 0.5;

function finish(plan: Omit<Plan, "vertexIn" | "vertexOut" | "end">): Plan {
  const vertexIn = VERTICES.map((v) => Math.min(...v.tris.map((i) => plan.seamIn[i])));
  const vertexOut = VERTICES.map((v) => Math.max(...v.tris.map((i) => plan.seamOut[i])));
  // A short rest at the end, so nothing is still moving when the real sheets take over.
  const end = 0.12 + Math.max(
    ...plan.seamOut.map((t) => t + SEAM_FADE),
    ...plan.lift.map((t) => t + plan.flight),
    ...plan.grow.map((t) => t + plan.growFor),
  );
  return { ...plan, vertexIn, vertexOut, end };
}

export const ASSEMBLE: Plan = (() => {
  const flight = 0.9;
  const seamIn = FROM_MIDDLE.map((r) => r * 0.5);
  const lift = FROM_MIDDLE.map((r) => 0.42 + r * 0.72);
  const land = lift.map((t) => t + flight);
  return finish({
    kind: "assemble",
    lift,
    flight,
    dissolve: [],
    dissolveFor: 0,
    grow: [],
    growFor: 0,
    seamIn,
    seamOut: land.map((t) => t - 0.12),
    shadow: [0.45, Math.max(...land)],
    outgoingShadow: [0, 0],
  });
})();

export const SWAP: Plan = (() => {
  const flight = 0.9;
  const dissolveFor = 0.4;
  const growFor = 0.5;
  // The sheet on top goes first, quickly, leaving its gold lattice behind.
  const dissolve = FROM_CORNER.map((r) => 0.02 + r * 0.42);
  // A piece of the sheet beneath leaves only once every piece over it has gone,
  // so it is never seen coming up through the sheet on top.
  const lift = MESH.map((_, i) =>
    Math.max(0.16 + FROM_CORNER[i] * 0.62, ...COVERED_BY[i].map((j) => dissolve[j] + dissolveFor * 0.92)),
  );
  const land = lift.map((t) => t + flight);
  return finish({
    kind: "swap",
    lift,
    flight,
    dissolve,
    dissolveFor,
    // The outgoing sheet re-forms in each cell the moment it is left.
    grow: lift.map((t) => t + 0.04),
    growFor,
    seamIn: dissolve.map((t) => t + 0.03),
    seamOut: land.map((t) => t - 0.1),
    shadow: [Math.min(...land) - 0.35, Math.max(...land)],
    outgoingShadow: [0.02, Math.max(...dissolve) + dissolveFor],
  });
})();

/* ---------------------------------------------------------------------------
   The frame loop
   ------------------------------------------------------------------------- */
export type Targets = {
  pieces: (HTMLElement | null)[];
  cuts: (HTMLElement | null)[];
  dims: (HTMLElement | null)[];
  seams: (SVGElement | null)[];
  vertices: (SVGElement | null)[];
  /** The incoming sheet's shadow, laid down at the front as it fills in. */
  shadow: HTMLElement | null;
  /** Swap only: the sheet on top, its shadow, the sheet beneath, and the outgoing sheet re-forming at the back. */
  outgoing?: HTMLElement | null;
  outgoingShadow?: HTMLElement | null;
  incoming?: HTMLElement | null;
  ghost?: HTMLElement | null;
  /** Swap only: where the sheet beneath lies right now (it may still be settling from a hover). */
  livePose?: () => Pose;
};

const EMPTY = "inset(50%)";

/** Plays a build and calls `done` on its last frame. Returns a function that stops it. */
export function play(plan: Plan, targets: Targets, done: () => void) {
  const swap = plan.kind === "swap";
  const starts: (Pose | null)[] = MESH.map(() => null);
  const settled = MESH.map(() => false);
  const clips = { outgoing: "", incoming: "", ghost: "" };

  const setClip = (el: HTMLElement | null | undefined, key: keyof typeof clips, value: string) => {
    if (!el || clips[key] === value) return;
    clips[key] = value;
    el.style.clipPath = value;
  };

  const frame = (t: number) => {
    /* Pieces */
    for (let i = 0; i < N; i++) {
      const piece = targets.pieces[i];
      const cut = targets.cuts[i];
      if (!piece || !cut || settled[i] || t < plan.lift[i]) continue;
      const p = clamp01((t - plan.lift[i]) / plan.flight);
      const sc = SCATTER[i];
      if (swap) {
        if (!starts[i]) {
          starts[i] = targets.livePose?.() ?? BACK;
          piece.style.visibility = "visible";
        }
        const from = starts[i]!;
        const e = CARRY(p);
        const arc = Math.sin(Math.PI * p);
        piece.style.transform = poseTransform({
          x: lerp(from.x, FRONT.x, e) + sc.drift * arc,
          y: lerp(from.y, FRONT.y, e) - sc.lift * arc,
          rotate: lerp(from.rotate, FRONT.rotate, e),
          scale: lerp(from.scale, FRONT.scale, e) * (1 + 0.045 * arc),
        });
        cut.style.transform = `rotateX(${(sc.tilt * arc).toFixed(2)}deg) rotateY(${(-sc.tilt * 0.6 * arc).toFixed(2)}deg) rotate(${(sc.spin * arc).toFixed(2)}deg)`;
        const dim = targets.dims[i];
        // The sheet beneath's shade lifts off with it; mid-flight a piece shades as it tips away from the light.
        if (dim) dim.style.opacity = Math.max(1 - smooth(0, 0.5, p), (0.25 + Math.abs(sc.tilt) / 40) * arc).toFixed(3);
        cut.style.setProperty("--seal", (1 - smooth(0, 0.32, p)).toFixed(3));
      } else {
        if (p > 0) piece.style.visibility = "visible";
        const e = 1 - SETTLE(p);
        cut.style.opacity = smooth(0, 0.3, p).toFixed(3);
        cut.style.transform = `translateY(${(30 * e).toFixed(2)}px) rotateX(${(sc.tilt * 1.8 * e).toFixed(2)}deg) rotate(${(sc.spin * 0.9 * e).toFixed(2)}deg) scale(${(0.5 + 0.5 * (1 - e)).toFixed(4)})`;
      }
      if (p >= 1) {
        settled[i] = true;
        // Let the browser redraw a landed piece at its final size, so its print is sharp before the real sheet takes over.
        piece.style.willChange = "auto";
        cut.style.willChange = "auto";
      }
    }

    /* The gold lines: drawn as a cell empties, brightened as its piece lands, then gone. */
    for (let i = 0; i < N; i++) {
      const seam = targets.seams[i];
      if (!seam) continue;
      const draw = OUT(clamp01((t - plan.seamIn[i]) / SEAM_DRAW));
      const f = (t - plan.seamOut[i]) / SEAM_FADE;
      const opacity = f < 0 ? 0.78 : Math.min(1, 0.78 + 0.5 * Math.max(0, 1 - f * 3)) * (1 - smooth(0.2, 1, f));
      seam.style.strokeDashoffset = (PERIMETER[i] * (1 - draw)).toFixed(1);
      seam.style.opacity = (draw > 0 ? opacity : 0).toFixed(3);
    }
    for (let v = 0; v < VERTICES.length; v++) {
      const dot = targets.vertices[v];
      if (dot) dot.style.opacity = (smooth(plan.vertexIn[v], plan.vertexIn[v] + 0.25, t) * (1 - smooth(plan.vertexOut[v], plan.vertexOut[v] + 0.35, t))).toFixed(3);
    }

    /* Shadows */
    if (targets.shadow) targets.shadow.style.opacity = smooth(plan.shadow[0], plan.shadow[1], t).toFixed(3);
    if (swap && targets.outgoingShadow) {
      targets.outgoingShadow.style.opacity = (1 - smooth(plan.outgoingShadow[0], plan.outgoingShadow[1], t)).toFixed(3);
    }

    if (!swap) return;

    /* The sheet on top comes apart cell by cell, each one turning down to a point. */
    let outgoing = "";
    let whole = true;
    for (let j = 0; j < N; j++) {
      const s = 1 - COLLAPSE(clamp01((t - plan.dissolve[j]) / plan.dissolveFor));
      if (s < 1) whole = false;
      if (s > 0.002) outgoing += trianglePath(MESH[j], s, SCATTER[j].twirl * (1 - s));
    }
    setClip(targets.outgoing, "outgoing", whole ? "none" : outgoing ? `path("${outgoing}")` : EMPTY);

    /* The sheet beneath loses each piece as it is lifted off. */
    let incoming = "";
    let intact = true;
    for (let i = 0; i < N; i++) {
      if (t < plan.lift[i]) incoming += trianglePath(MESH[i], 1);
      else intact = false;
    }
    setClip(targets.incoming, "incoming", intact ? "none" : incoming ? `path("${incoming}")` : EMPTY);

    /* And the outgoing sheet re-forms at the back, in the cells just left. */
    let ghost = "";
    let full = true;
    for (let i = 0; i < N; i++) {
      const s = OUT(clamp01((t - plan.grow[i]) / plan.growFor));
      if (s < 1) full = false;
      if (s > 0.002) ghost += trianglePath(MESH[i], s, -SCATTER[i].twirl * 0.6 * (1 - s));
    }
    setClip(targets.ghost, "ghost", full ? "none" : ghost ? `path("${ghost}")` : EMPTY);
  };

  let raf = 0;
  let start = 0;
  const tick = (now: number) => {
    if (!start) start = now;
    const t = (now - start) / 1000;
    frame(Math.min(t, plan.end));
    if (t >= plan.end) done();
    else raf = requestAnimationFrame(tick);
  };
  frame(0);
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
