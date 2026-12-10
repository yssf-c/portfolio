"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatPostDate, type BlogPost } from "@/lib/blog-data";
import { noteIdentity, simulateGBM } from "@/lib/field-notes";
import { parseBoard, squareIndex } from "@/lib/chess-board";

/**
 * The Blog section as one thread. A single gold line leaves the sentence that
 * invites you to pull on it, is drawn as the page scrolls, and passes through
 * every note on its way to the link at the foot. Inside a note it stops being
 * a line and becomes that note's subject: one simulated price among eight in
 * the markets note, the road a knight took in the chess note.
 *
 * The section marks where the thread starts and ends: `data-thread-heading`
 * on its heading, `data-thread-start` on the sentence, `data-thread-end` on
 * the closing link's words.
 */

type Point = [number, number];
type Box = { left: number; top: number; right: number; bottom: number };
type Kind = ReturnType<typeof noteIdentity>["kind"];
type Geometry = {
  width: number;
  /** The page's side padding, which the thread borrows as a lane on narrow screens. */
  pad: number;
  /** Notes sit beside their figures, rather than under them. */
  wide: boolean;
  heading: Box;
  start: Box;
  end: Box;
  rows: { row: Box; figure: Box; kind: Kind }[];
};

/**
 * A real knight. Gemini 3.8 Flash played Black in its second game against
 * Stockfish in the September 2026 run (public/blog/data/chessllm-v3-games.json) and
 * won it. Its queen's knight moved on plies 20, 38, 42 and 44, and the board
 * is the position after the last of them, 22...Nxc1.
 */
const KNIGHT = {
  squares: ["b8", "c6", "e5", "d3", "c1"],
  position: "r2r2k1/pp4bp/4q1p1/5p2/Q3p3/4P2P/P2N1PP1/1Rn2RK1",
};
const PIECES: Record<string, string> = {
  K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙",
  k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟",
};

const DEFAULT_SIGMA = 21.4;
const MAX_SIGMA = 50;
/** The chart's price axis is logarithmic and fixed, so turning σ up visibly fans the paths out. */
const LOW = Math.log(40), HIGH = Math.log(320);
const chartY = (price: number) => 1 - (Math.log(Math.min(320, Math.max(40, price))) - LOW) / (HIGH - LOW);

const GUTTER = 80;

/** Rounds the corners of a route laid out in straight runs. */
function soften(route: Point[], radius: number): Point[] {
  const points = route.filter((point, i) => i === 0 || Math.hypot(point[0] - route[i - 1][0], point[1] - route[i - 1][1]) > 0.5);
  const out: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1], [cx, cy] = points[i], [nx, ny] = points[i + 1];
    const before = Math.hypot(cx - px, cy - py), after = Math.hypot(nx - cx, ny - cy);
    const r = Math.min(radius, before / 2, after / 2);
    const ax = cx + ((px - cx) / before) * r, ay = cy + ((py - cy) / before) * r;
    const bx = cx + ((nx - cx) / after) * r, by = cy + ((ny - cy) / after) * r;
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      out.push([(1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx, (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t * t * by]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/**
 * The whole thread as one polyline, with two running totals along it: its
 * length, and a "depth" that follows how far down the page it has got.
 * Scrolling draws the thread by depth, so the part being drawn is always the
 * part on screen, however long it is.
 */
function layThread(geometry: Geometry, chart: Point[]) {
  const { width, pad, wide, rows } = geometry;
  const margin = pad * 0.55;
  const laneLeft = -margin, laneRight = width + margin;
  const radius = wide ? 22 : 11;
  const stretches: Point[][] = [];

  const startY = geometry.start.bottom + 3;
  const endY = geometry.end.bottom + 4;
  let gap = (geometry.heading.bottom + rows[0].row.top) / 2;
  let route: Point[] = [[geometry.start.left, startY], [laneRight, startY], [laneRight, gap]];

  rows.forEach(({ row, figure, kind }, i) => {
    const nextGap = i < rows.length - 1 ? (row.bottom + rows[i + 1].row.top) / 2 : endY;
    const figureWidth = figure.right - figure.left, figureHeight = figure.bottom - figure.top;
    if (kind === "chess") {
      const hops = KNIGHT.squares.map((square): Point => {
        const index = squareIndex(square);
        return [figure.left + ((index % 8) + 0.5) * (figureWidth / 8), figure.top + (Math.floor(index / 8) + 0.5) * (figureHeight / 8)];
      });
      route.push([hops[0][0], gap], hops[0]);
      stretches.push(soften(route, radius), hops);
      const last = hops[hops.length - 1];
      // Beside the board there is nothing below it; stacked, the note's words are, so the thread steps round them.
      route = wide
        ? [last, [last[0], nextGap]]
        : [last, [last[0], figure.bottom + 18], [laneLeft, figure.bottom + 18], [laneLeft, nextGap]];
    } else {
      // A figure with nothing to say for itself is underlined in passing.
      const inner: Point[] =
        kind === "markets"
          ? chart.map(([x, y]) => [figure.left + x * figureWidth, figure.top + y * figureHeight])
          : [[figure.left, figure.bottom + 12], [figure.right, figure.bottom + 12]];
      const left = wide && figure.left > width * 0.2 ? figure.left - GUTTER / 2 : laneLeft;
      const right = wide && figure.right < width * 0.8 ? figure.right + GUTTER / 2 : laneRight;
      route.push([left, gap], [left, inner[0][1]], inner[0]);
      stretches.push(soften(route, radius), inner);
      const last = inner[inner.length - 1];
      route = [last, [right, last[1]], [right, nextGap]];
    }
    gap = nextGap;
  });

  // Along under the closing link, stopping at whichever end of it is further.
  const from = route[route.length - 1][0];
  route.push([from > geometry.end.right ? geometry.end.left : geometry.end.right, endY]);
  stretches.push(soften(route, radius));

  // Depth is how far down the page the thread has reached so far, plus a
  // little for every pixel travelled, so that a run across the page, or a
  // price climbing back up it, is still drawn over some scrolling.
  const points: Point[] = [], lengths: number[] = [], depths: number[] = [];
  let length = 0, drag = 0, lowest = startY;
  stretches.forEach((stretch, k) => {
    const figure = k % 2 === 1;
    stretch.forEach((point, i) => {
      if (i === 0 && points.length) return;
      const previous = points[points.length - 1] ?? point;
      const step = Math.hypot(point[0] - previous[0], point[1] - previous[1]);
      length += step;
      drag += step * (figure ? 0.3 : 0.1);
      lowest = Math.max(lowest, point[1]);
      points.push(point);
      lengths.push(length);
      depths.push(lowest - startY + drag);
    });
  });
  const scale = (endY - startY) / depths[depths.length - 1];
  return {
    points,
    lengths,
    depths: depths.map((depth) => depth * scale),
    d: points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(""),
    top: startY,
    bottom: endY,
  };
}

/** The value of `to` where `from`, which only ever grows, reaches `value`. */
function along(from: number[], to: number[], value: number) {
  let low = 0, high = from.length - 1;
  if (value <= from[0]) return to[0];
  if (value >= from[high]) return to[high];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (from[middle] <= value) low = middle;
    else high = middle;
  }
  const t = (value - from[low]) / (from[high] - from[low] || 1);
  return to[low] + (to[high] - to[low]) * t;
}

export function BlogThread({ posts }: { posts: BlogPost[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const beadRef = useRef<SVGCircleElement>(null);
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [sigma, setSigma] = useState(DEFAULT_SIGMA);
  const notes = useMemo(() => posts.map((post) => ({ post, note: noteIdentity(post) })), [posts]);

  // Eight prices from the same random draws; the first of them is the thread.
  const prices = useMemo(() => simulateGBM(sigma / 100), [sigma]);
  const chart = useMemo(() => prices[0].map((price, day): Point => [day / (prices[0].length - 1), chartY(price)]), [prices]);

  const measure = useCallback(() => {
    const root = rootRef.current;
    const section = root?.closest("section");
    const heading = section?.querySelector("[data-thread-heading]");
    const start = section?.querySelector("[data-thread-start]");
    const end = section?.querySelector("[data-thread-end]");
    if (!root || !heading || !start || !end) return;
    const origin = root.getBoundingClientRect();
    if (!origin.width) return;
    const box = (element: Element): Box => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left - origin.left, top: rect.top - origin.top, right: rect.right - origin.left, bottom: rect.bottom - origin.top };
    };
    const rows = [...root.querySelectorAll<HTMLElement>("[data-thread-row]")].map((row) => ({
      row: box(row),
      figure: box(row.querySelector("[data-thread-figure]")!),
      kind: row.dataset.threadRow as Kind,
    }));
    if (!rows.length) return;
    // The last line of the sentence is the one the thread underlines.
    const lines = start.getClientRects();
    const line = lines[lines.length - 1] ?? start.getBoundingClientRect();
    const next: Geometry = {
      width: origin.width,
      pad: window.innerWidth >= 768 ? 48 : 24,
      wide: window.matchMedia("(min-width: 1024px)").matches,
      heading: box(heading),
      start: { left: line.left - origin.left, top: line.top - origin.top, right: line.right - origin.left, bottom: line.bottom - origin.top },
      end: box(end),
      rows,
    };
    setGeometry((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const section = root?.closest("section");
    if (!root || !section) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(section);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => observer.disconnect();
  }, [measure]);

  const thread = useMemo(() => (geometry ? layThread(geometry, chart) : null), [geometry, chart]);

  // Draw the thread down to a line a little below the middle of the window.
  const shown = useRef(0);
  useEffect(() => {
    const root = rootRef.current, path = pathRef.current, bead = beadRef.current;
    if (!root || !path || !bead || !thread) return;
    const section = root.closest("section");
    const { lengths, points } = thread;
    const total = lengths[lengths.length - 1];
    const deepest = thread.depths[thread.depths.length - 1];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;

    // Where the thread sits on the page, measured when the layout changes
    // rather than on every scroll.
    let rootTop = 0;
    const readTop = () => {
      rootTop = root.getBoundingClientRect().top + window.scrollY;
    };
    readTop();

    const target = () => {
      if (still) return deepest;
      const line = window.scrollY + window.innerHeight * 0.72 - rootTop;
      return Math.min(deepest, Math.max(0, line - thread.top));
    };
    /** The first point at least `length` along the thread (lengths only ever grow), or -1 past the end. */
    const tipAt = (length: number) => {
      let low = 0, high = lengths.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (lengths[middle] < length) low = middle + 1;
        else high = middle;
      }
      return low < lengths.length ? low : -1;
    };
    let painted = Number.NaN;
    const paint = () => {
      if (Math.abs(shown.current - painted) < 0.01) return;
      painted = shown.current;
      const length = along(thread.depths, lengths, shown.current);
      path.style.strokeDasharray = `${length.toFixed(1)} ${(total + 10).toFixed(1)}`;
      const tip = tipAt(length);
      const [x, y] = points[Math.max(0, tip)];
      const [px, py] = points[Math.max(0, tip - 1)];
      const span = lengths[Math.max(0, tip)] - lengths[Math.max(0, tip - 1)] || 1;
      const t = tip > 0 ? (length - lengths[tip - 1]) / span : 1;
      const bx = (px + (x - px) * t).toFixed(1), by = (py + (y - py) * t).toFixed(1);
      // A 2D translate: SVG children are never composited on their own, and a
      // 3D transform on one is flattened inconsistently (WebKit). The circle sits
      // at 0,0 in the unscaled 1px svg, so px here are user units.
      bead.style.transform = `translate(${bx}px, ${by}px)`;
      bead.style.opacity = length > 1 ? "1" : "0";
    };
    let last = 0;
    const step = (now: number) => {
      const goal = target();
      const distance = goal - shown.current;
      // Eased by the clock, so a slow frame rate does not leave the thread behind.
      const ease = 1 - Math.exp(-Math.min(100, now - last) / 130);
      last = now;
      shown.current = Math.abs(distance) < 0.5 ? goal : shown.current + distance * ease;
      paint();
      frame = shown.current === goal ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
      if (frame) return;
      // Scrolling anywhere the drawn length cannot change (well above or below
      // the section) costs nothing: no frame is asked for.
      const goal = target();
      if (Math.abs(goal - shown.current) < 0.5) {
        shown.current = goal;
        paint();
        return;
      }
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const remeasure = () => {
      readTop();
      wake();
    };

    // A change of shape (a resize, a new σ) keeps as much drawn as there was.
    shown.current = Math.min(shown.current, deepest);
    if (still) shown.current = deepest;
    paint();
    wake();
    const observer = new ResizeObserver(remeasure);
    observer.observe(document.documentElement);
    observer.observe(root);
    if (section) observer.observe(section);
    document.fonts?.ready.then(remeasure).catch(() => {});
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", remeasure, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", remeasure);
    };
  }, [thread]);

  // Moving across a markets chart tunes σ. Its figure is found and measured on
  // entry, and measured again only after the page has scrolled or resized.
  const marketsFigureRef = useRef<Element | null>(null);
  const figureRect = useRef<DOMRect | null>(null);
  const sigmaRef = useRef(DEFAULT_SIGMA);
  useEffect(() => {
    const forget = () => {
      figureRect.current = null;
    };
    window.addEventListener("scroll", forget, { passive: true });
    window.addEventListener("resize", forget, { passive: true });
    return () => {
      window.removeEventListener("scroll", forget);
      window.removeEventListener("resize", forget);
    };
  }, []);
  const enter = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    marketsFigureRef.current = event.currentTarget.querySelector("[data-thread-figure]");
    figureRect.current = marketsFigureRef.current?.getBoundingClientRect() ?? null;
  };
  const tune = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    if (!marketsFigureRef.current || !event.currentTarget.contains(marketsFigureRef.current)) {
      marketsFigureRef.current = event.currentTarget.querySelector("[data-thread-figure]");
      figureRect.current = null;
    }
    const figure = (figureRect.current ??= marketsFigureRef.current?.getBoundingClientRect() ?? null);
    if (!figure) return;
    const across = Math.min(1, Math.max(0, (event.clientX - figure.left) / figure.width));
    const next = Math.round(across * MAX_SIGMA * 2) / 2;
    if (next === sigmaRef.current) return;
    sigmaRef.current = next;
    setSigma(next);
  };

  return (
    <div ref={rootRef} className="thread">
      {notes.map(({ post, note }, index) => (
        <article
          key={post.slug}
          className="thread-note"
          data-thread-row={note.kind}
          data-flip={index % 2 ? "" : undefined}
          onPointerEnter={note.kind === "markets" ? enter : undefined}
          onPointerMove={note.kind === "markets" ? tune : undefined}
        >
          <div className="thread-note-text">
            <p className="thread-note-meta">
              <span>{note.category}</span>
              <span>{post.readingTimeMinutes} min read</span>
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>
            </p>
            <h3 className="thread-note-title">
              <Link href={`/blog/${post.slug}`}>{note.title}</Link>
            </h3>
            <p className="thread-note-sub">{note.subtitle}</p>
            <span className="thread-note-open" aria-hidden="true">
              Read the note <ArrowUpRight />
            </span>
          </div>

          {note.kind === "markets" ? (
            <div className="thread-figure thread-chart">
              <div className="thread-chart-plot" data-thread-figure>
                <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
                  <line className="thread-chart-base" x1="0" x2="1000" y1={chartY(100) * 1000} y2={chartY(100) * 1000} />
                  {prices.slice(1).map((path, i) => (
                    <path
                      key={i}
                      className="thread-chart-path"
                      d={path.map((price, day) => `${day ? "L" : "M"}${((day / (path.length - 1)) * 1000).toFixed(1)} ${(chartY(price) * 1000).toFixed(1)}`).join("")}
                    />
                  ))}
                </svg>
              </div>
              <p className="thread-caption">
                <output aria-live="off">σ {sigma.toFixed(1)}%</output>
                <span>
                  Eight simulated prices from the same random draws.
                  <span className="thread-caption-hint"> Move across the chart to turn the volatility up.</span>
                </span>
              </p>
            </div>
          ) : note.kind === "chess" ? (
            <div className="thread-figure thread-chess">
              <div
                className="thread-board"
                data-thread-figure
                role="img"
                aria-label="A chess position from the benchmark, with the route of Black’s knight from b8 to c1."
              >
                {parseBoard(KNIGHT.position).map((piece, i) => {
                  const visit = KNIGHT.squares.findIndex((square) => squareIndex(square) === i);
                  return (
                    <span
                      key={i}
                      data-dark={(Math.floor(i / 8) + (i % 8)) % 2 ? "" : undefined}
                      data-visit={visit >= 0 ? (visit === KNIGHT.squares.length - 1 ? "last" : "") : undefined}
                    >
                      {/* U+FE0E keeps the pieces as text where a phone would draw emoji. */}
                      {piece && `${PIECES[piece]}︎`}
                    </span>
                  );
                })}
              </div>
              <p className="thread-caption">
                <output>{KNIGHT.squares.join(" ")}</output>
                <span>Gemini 3.8 Flash’s knight in a game it won against Stockfish, ending on the bishop at c1.</span>
              </p>
            </div>
          ) : (
            <div className="thread-figure thread-plain" data-thread-figure aria-hidden="true">
              {note.number}
            </div>
          )}
        </article>
      ))}

      {thread && (
        <svg className="thread-line" aria-hidden="true">
          <path ref={pathRef} d={thread.d} />
          <circle ref={beadRef} cx="0" cy="0" r="3.5" />
        </svg>
      )}
    </div>
  );
}
