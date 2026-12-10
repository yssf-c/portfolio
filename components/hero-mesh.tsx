"use client";

import { useEffect, useRef } from "react";
import { cavity, insert, seed, triangulate, type Points, type Triangle } from "@/lib/delaunay";
import { mulberry32 } from "@/lib/rng";
import { INTRO_MS } from "@/components/preloader";

/**
 * The hero monogram, drawn as a Delaunay triangulation: points are sampled
 * along and inside the letters and across the rest of the hero, triangulated,
 * and the letters are the triangles that fall inside the glyphs. On load the
 * triangulation is built in view, a point at a time, so the letters come
 * together out of coarse facets. The pointer is a live vertex, and a click
 * keeps it.
 */

export type MeshStats = { vertices: number; triangles: number };

type Props = {
  /** The two halves of the monogram; the gap between them is left for the Arabic name. */
  left: string;
  right: string;
  onLayout?: (layout: { size: number; gap: number; centerY: number }) => void;
  onStats?: (stats: MeshStats) => void;
};

const BUILD_DELAY = 300;
const BUILD_MS = 2900;
/** Points land slowly at first, so the first triangles can be watched splitting. */
const BUILD_EASE = 2.3;
/** How long a new triangle stays gold, and a new point stays marked. */
const FLASH_MS = 460;
const DOT_MS = 620;
const SETTLE_MS = 620;
const MAX_PINNED = 160;
/** Room kept around the letters on the filled layer and its stencil, in CSS pixels. */
const LAYER_PAD = 24;
/** Steady facets' fills are batched by tone into this many steps (0.004 alpha apart). */
const TONE_STEPS = 64;
const HAIR_ALPHA = 0.075;
/**
 * Facets used to be stroked one by one, so every shared edge stacked two
 * hairlines. The batched path strokes each edge once, at the stacked alpha.
 */
const HAIR_PAIR_ALPHA = 1 - (1 - HAIR_ALPHA) ** 2;
/** Each round join stacked once per facet at a vertex; dots restore the layers past two. */
const MAX_DEGREE = 24;
const SEAM_ALPHA = 0.55;
/**
 * One by one, a facet's seam was stroked, then half covered by its neighbour's
 * fill, then stroked again by the neighbour: one half of each shared seam had
 * two layers, the other about one. One batched stroke at this alpha matches
 * their mean coverage.
 */
const SEAM_BATCH_ALPHA = 1 - ((1 - SEAM_ALPHA) * (2 - SEAM_ALPHA)) / 2;
/** Per-facet record for the ones drawn on their own: 6 coordinates, show, glow, tone, fill, flags. */
const SPECIAL = 11;
const SPECIAL_HAIR = 1;
const SPECIAL_LAYER = 2;

export function HeroMesh({ left, right, onLayout, onStats }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const callbacks = useRef({ onLayout, onStats });
  useEffect(() => {
    callbacks.current = { onLayout, onStats };
  }, [onLayout, onStats]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const layer = document.createElement("canvas");
    const layerCtx = layer.getContext("2d")!;
    // The letters at device resolution, used to cut the filled layer to shape.
    const stencil = document.createElement("canvas");

    let disposed = false;
    let frame = 0;
    let retryTimer = 0;
    let buildGen = 0;
    let width = 0, height = 0, dpr = 1;
    let points: Points = { x: [], y: [] };
    let triangles: Triangle[] = [];
    let helper = 0; // index of the first of the three far-away helper points
    let shade: number[] = []; // per-point, so a facet keeps its tone when the mesh changes
    let drawGlyphs: (target: CanvasRenderingContext2D) => void = () => {};
    let glyphBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
    // Where `layer` and `stencil` sit on the main canvas, in whole device pixels.
    let boxX = 0, boxY = 0;
    let pinned = 0;
    let retries = 0;
    let started = 0;
    // The construction: points go in in `order`, `built` of them so far.
    let order: number[] = [];
    let built = 0;
    let doneAt = -Infinity;
    let glyphPoints = 0; // points [0, glyphPoints) lie on or inside the letters
    let landed: number[] = []; // per-point, when it went in
    let replay = !reduceMotion; // only the first build is animated, not a resize
    let lastReport = 0;
    // On a first visit the opening curtain is still down when this mounts; start as it lifts.
    const introDelay = document.documentElement.dataset.intro === "play" ? INTRO_MS : 0;
    let pointer: { x: number; y: number } | null = null;
    let colors = { fg: "0 0% 100%", bg: "0 0% 0%", gold: "42 45% 75%" };
    // Every fixed style string, built once per theme rather than once per facet.
    let styles = { hair: "", dots: [] as string[], tones: [] as string[], seam: "", gold: "", goldFan: "" };
    let hostRect: DOMRect | null = null;
    let onScreen = true;

    // Reused across frames, so drawing allocates next to nothing.
    const toneTris: number[][] = Array.from({ length: TONE_STEPS }, () => []);
    const toneCount = new Int32Array(TONE_STEPS);
    const dotXY: number[][] = Array.from({ length: MAX_DEGREE + 1 }, () => []);
    const dotCount = new Int32Array(MAX_DEGREE + 1);
    const special: number[] = [];
    let specialCount = 0;
    let degree = new Uint16Array(0);
    // Per-frame state read by `addFacet`.
    let live: { x: number; y: number } | null = null;
    let reach = 0, reach2 = 0, hasLayer = false;
    let cullX0 = 0, cullY0 = 0, cullX1 = 0, cullY1 = 0;

    const readColors = () => {
      const style = getComputedStyle(document.documentElement);
      colors = {
        fg: style.getPropertyValue("--foreground").trim(),
        bg: style.getPropertyValue("--background").trim(),
        gold: style.getPropertyValue("--gold").trim(),
      };
      styles = {
        hair: `hsl(${colors.fg} / ${HAIR_PAIR_ALPHA})`,
        dots: Array.from({ length: MAX_DEGREE + 1 }, (_, d) =>
          d < 3 ? "" : `hsl(${colors.fg} / ${1 - (1 - HAIR_ALPHA) ** (d - 2)})`,
        ),
        tones: Array.from(
          { length: TONE_STEPS },
          (_, b) => `hsl(${colors.fg} / ${0.74 + 0.26 * (b / (TONE_STEPS - 1))})`,
        ),
        seam: `hsl(${colors.bg} / ${SEAM_BATCH_ALPHA})`,
        gold: `hsl(${colors.gold})`,
        goldFan: `hsl(${colors.gold} / 0.9)`,
      };
    };

    const getHostRect = () => (hostRect ??= host.getBoundingClientRect());
    const invalidateRect = () => {
      hostRect = null;
    };

    const build = async () => {
      const gen = ++buildGen;
      window.clearTimeout(retryTimer);
      const rect = host.getBoundingClientRect();
      hostRect = rect;
      width = Math.round(rect.width);
      height = Math.round(rect.height);
      if (!width || !height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      // Only the webfont itself: next/font's metric fallback face is a local font
      // that may not exist, and waiting on it would never finish.
      const family =
        getComputedStyle(document.documentElement).getPropertyValue("--font-inter").split(",")[0].trim() ||
        "sans-serif";
      // Four letters and the gap come to about 3.5em.
      const size = Math.round(Math.min((width * 0.9) / 3.5, height * 0.4, 310));
      const font = `600 ${size}px ${family}`;
      try {
        await document.fonts.load(font);
      } catch {
        // Fall back to whatever the browser resolves.
      }
      if (disposed || gen !== buildGen) return;
      // The webfont can still be on its way on a first visit: wait for it rather
      // than drawing the letters in a fallback face.
      if (!document.fonts.check(font) && retries < 5) {
        retries++;
        window.clearTimeout(retryTimer);
        retryTimer = window.setTimeout(() => !disposed && build(), 250 * retries);
        return;
      }

      const gap = size * 0.66;
      const centerY = height * 0.43;
      ctx.font = font;
      const metrics = ctx.measureText("Y");
      const cap = metrics.actualBoundingBoxAscent || size * 0.73;
      const baseline = centerY + cap / 2;
      drawGlyphs = (target) => {
        target.font = font;
        target.textBaseline = "alphabetic";
        target.textAlign = "right";
        target.fillText(left, width / 2 - gap / 2, baseline);
        target.textAlign = "left";
        target.fillText(right, width / 2 + gap / 2, baseline);
      };
      callbacks.current.onLayout?.({ size, gap, centerY });

      // Rasterise the letters once, at CSS pixel size, to test points against.
      const mask = document.createElement("canvas");
      mask.width = width;
      mask.height = height;
      const maskCtx = mask.getContext("2d", { willReadFrequently: true })!;
      maskCtx.fillStyle = "#000";
      drawGlyphs(maskCtx);
      const alpha = maskCtx.getImageData(0, 0, width, height).data;
      mask.width = 0;
      mask.height = 0;
      const inside = (x: number, y: number) => {
        const px = Math.round(x), py = Math.round(y);
        if (px < 0 || py < 0 || px >= width || py >= height) return false;
        return alpha[(py * width + px) * 4 + 3] > 127;
      };

      const random = mulberry32(20261120);
      const px: number[] = [], py: number[] = [];
      const cell = Math.max(4, size / 30);
      const grid = new Map<number, number[]>();
      const cellKey = (cx: number, cy: number) => (cx + 64) * 8192 + (cy + 64);
      const tryAdd = (x: number, y: number, r: number) => {
        const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
        const reach = Math.ceil(r / cell);
        for (let i = cx - reach; i <= cx + reach; i++)
          for (let j = cy - reach; j <= cy + reach; j++) {
            const bucket = grid.get(cellKey(i, j));
            if (!bucket) continue;
            for (const k of bucket) if ((px[k] - x) ** 2 + (py[k] - y) ** 2 < r * r) return false;
          }
        const key = cellKey(cx, cy);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key)!.push(px.length);
        px.push(x);
        py.push(y);
        return true;
      };

      // 1. Along the outlines, densely, so the mesh follows the letterforms.
      const scan = (sx0: number, sy0: number, sx1: number, sy1: number) => {
        let x0 = width, y0 = height, x1 = 0, y1 = 0;
        const outline: [number, number][] = [];
        for (let y = sy0; y < sy1; y += 2)
          for (let x = sx0; x < sx1; x += 2) {
            if (!inside(x, y)) continue;
            x0 = Math.min(x0, x); x1 = Math.max(x1, x);
            y0 = Math.min(y0, y); y1 = Math.max(y1, y);
            if (!inside(x - 2, y) || !inside(x + 2, y) || !inside(x, y - 2) || !inside(x, y + 2))
              outline.push([x, y]);
          }
        return { x0, y0, x1, y1, outline };
      };
      // Only the band the letters can occupy, with a generous margin. Starts stay
      // on the even grid, so the samples (and their order) match a full scan.
      const scanMargin = Math.ceil(size * 0.5) + 4;
      const both = ctx.measureText(left + right);
      const ascent = Math.max(cap, both.actualBoundingBoxAscent || 0, size);
      const descent = Math.max(both.actualBoundingBoxDescent || 0, size * 0.35);
      const sx0 = Math.max(0, Math.floor(width / 2 - gap / 2 - ctx.measureText(left).width - scanMargin)) & ~1;
      const sx1 = Math.min(width, Math.ceil(width / 2 + gap / 2 + ctx.measureText(right).width + scanMargin));
      const sy0 = Math.max(0, Math.floor(baseline - ascent - scanMargin)) & ~1;
      const sy1 = Math.min(height, Math.ceil(baseline + descent + scanMargin));
      let found =
        Number.isFinite(sx0 + sx1 + sy0 + sy1) && sx0 < sx1 && sy0 < sy1 ? scan(sx0, sy0, sx1, sy1) : null;
      // Nothing found, or the letters reach the band's edge: scan everything.
      if (
        !found ||
        found.x0 > found.x1 ||
        (sx0 > 0 && found.x0 <= sx0) ||
        (sy0 > 0 && found.y0 <= sy0) ||
        (sx1 < width && found.x1 >= sx1 - 2) ||
        (sy1 < height && found.y1 >= sy1 - 2)
      )
        found = scan(0, 0, width, height);
      const { x0, y0, x1, y1, outline } = found;
      glyphBox = { x0, y0, x1, y1 };

      // The filled layer and the stencil only need to cover the letters: crop
      // both to them, on whole device pixels so the letter edges stay exact.
      let boxW = 0, boxH = 0;
      if (x0 <= x1 && y0 <= y1) {
        boxX = Math.min(canvas.width, Math.max(0, Math.floor((x0 - LAYER_PAD) * dpr)));
        boxY = Math.min(canvas.height, Math.max(0, Math.floor((y0 - LAYER_PAD) * dpr)));
        boxW = Math.max(0, Math.min(canvas.width, Math.ceil((x1 + LAYER_PAD) * dpr)) - boxX);
        boxH = Math.max(0, Math.min(canvas.height, Math.ceil((y1 + LAYER_PAD) * dpr)) - boxY);
      } else {
        boxX = boxY = 0;
      }
      for (const c of [layer, stencil]) {
        c.width = boxW;
        c.height = boxH;
      }
      if (boxW && boxH) {
        const stencilCtx = stencil.getContext("2d")!;
        stencilCtx.setTransform(dpr, 0, 0, dpr, -boxX, -boxY);
        stencilCtx.fillStyle = "#000";
        drawGlyphs(stencilCtx);
      }
      for (let i = outline.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [outline[i], outline[j]] = [outline[j], outline[i]];
      }
      const outlineGap = Math.max(6, size / 26);
      for (const [x, y] of outline) tryAdd(x, y, outlineGap);

      // 2. Inside the strokes.
      const innerGap = Math.max(8, size / 15);
      for (let i = 0; i < 16000; i++) {
        const x = x0 + random() * (x1 - x0), y = y0 + random() * (y1 - y0);
        if (inside(x, y)) tryAdd(x, y, innerGap);
      }

      glyphPoints = px.length;

      // 3. Everywhere else, growing sparser away from the letters.
      const margin = 48;
      for (let i = 0; i < 9000; i++) {
        const x = -margin + random() * (width + margin * 2);
        const y = -margin + random() * (height + margin * 2);
        if (inside(x, y)) continue;
        const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1);
        const away = Math.min(1, Math.hypot(dx, dy) / (Math.max(width, height) * 0.4));
        tryAdd(x, y, size * (0.1 + 0.34 * away));
      }
      // A ring just past the edges so the mesh always covers the hero.
      const ring = size * 0.5;
      for (let x = -margin; x <= width + margin; x += ring) {
        tryAdd(x + random() * 8, -margin - random() * 8, ring * 0.5);
        tryAdd(x + random() * 8, height + margin + random() * 8, ring * 0.5);
      }
      for (let y = -margin; y <= height + margin; y += ring) {
        tryAdd(-margin - random() * 8, y + random() * 8, ring * 0.5);
        tryAdd(width + margin + random() * 8, y + random() * 8, ring * 0.5);
      }

      points = { x: px, y: py };
      helper = px.length;
      order = px.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      landed = [];
      pinned = 0;
      if (replay) {
        replay = false;
        triangles = seed(points);
        built = 0;
        doneAt = Infinity;
        started = performance.now();
      } else {
        triangles = triangulate(points);
        built = order.length;
        doneAt = -Infinity;
      }
      shade = points.x.map(() => random());
      report();
      schedule();
    };

    const report = () => {
      let count = 0;
      for (const t of triangles) if (!touchesHelper(t)) count++;
      callbacks.current.onStats?.({ vertices: points.x.length - 3, triangles: count });
    };

    const touchesHelper = (t: { a: number; b: number; c: number }) =>
      (t.a >= helper && t.a < helper + 3) ||
      (t.b >= helper && t.b < helper + 3) ||
      (t.c >= helper && t.c < helper + 3);

    // Nothing is drawn while the hero is off screen or the tab is hidden; `schedule` picks it back up.
    const schedule = () => {
      if (!frame && onScreen && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const trace = (c: CanvasRenderingContext2D, v: number[], i: number) => {
      c.moveTo(v[i], v[i + 1]);
      c.lineTo(v[i + 2], v[i + 3]);
      c.lineTo(v[i + 4], v[i + 5]);
      c.closePath();
    };

    /**
     * One facet of this frame. Steady hairlines go straight onto the main
     * canvas's batched path, steady letter fills into their tone bucket; only
     * facets that are appearing, settling or glowing are kept to draw one by one.
     */
    const addFacet = (
      ax: number, ay: number, bx: number, by: number, cx: number, cy: number,
      tone: number, show: number, flash: number, fill: number,
      va: number, vb: number, vc: number,
    ) => {
      let glow = 0;
      if (live) {
        const dx = (ax + bx + cx) / 3 - live.x, dy = (ay + by + cy) / 3 - live.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < reach2) glow = (1 - Math.sqrt(d2) / reach) ** 2;
      }
      glow = Math.max(glow, flash * 0.9);
      let flags = 0;
      if (glow > 0.02 || show < 1) flags |= SPECIAL_HAIR;
      else {
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.lineTo(cx, cy);
        ctx.closePath();
        degree[va]++;
        degree[vb]++;
        if (vc >= 0) degree[vc]++;
      }
      if (fill > 0 && hasLayer) {
        const minX = Math.min(ax, bx, cx), maxX = Math.max(ax, bx, cx);
        const minY = Math.min(ay, by, cy), maxY = Math.max(ay, by, cy);
        if (!(maxX < cullX0 || minX > cullX1 || maxY < cullY0 || minY > cullY1)) {
          if (show >= 1 && fill >= 1 && glow <= 0.02) {
            const b = Math.round(tone * (TONE_STEPS - 1));
            const list = toneTris[b];
            const n = toneCount[b];
            list[n] = ax; list[n + 1] = ay;
            list[n + 2] = bx; list[n + 3] = by;
            list[n + 4] = cx; list[n + 5] = cy;
            toneCount[b] = n + 6;
          } else flags |= SPECIAL_LAYER;
        }
      }
      if (!flags) return;
      const s = specialCount;
      special[s] = ax; special[s + 1] = ay;
      special[s + 2] = bx; special[s + 3] = by;
      special[s + 4] = cx; special[s + 5] = cy;
      special[s + 6] = show;
      special[s + 7] = glow;
      special[s + 8] = tone;
      special[s + 9] = fill;
      special[s + 10] = flags;
      specialCount = s + SPECIAL;
    };

    const draw = (now: number) => {
      frame = 0;
      if (disposed || !width) return;
      const { x, y } = points;

      // Build: insert the points due by now, and date what each one makes.
      if (built < order.length) {
        const t = (now - started - BUILD_DELAY - introDelay) / BUILD_MS;
        const due = t >= 1 ? order.length : t <= 0 ? 0 : Math.max(3, Math.ceil(order.length * t ** BUILD_EASE));
        while (built < due) {
          const index = order[built++];
          const made = insert(triangles, points, index);
          for (let k = 1; k <= made; k++) triangles[triangles.length - k].born = now;
          landed[index] = now;
        }
        if (built === order.length) doneAt = now;
        if (built === order.length || now - lastReport > 60) {
          lastReport = now;
          report();
        }
      }
      const building = built < order.length;
      const settling = now - doneAt < SETTLE_MS;
      const animating = building || settling;
      // Until the mesh is whole, only facets made of letter points are filled,
      // so the letters arrive in shards; the slivers along their edges follow.
      const rest = building ? 0 : Math.min(1, Math.max(0, (now - doneAt) / (SETTLE_MS * 0.7)));

      // The pointer joins the mesh for this frame only.
      live = pointer && !animating ? pointer : null;
      let bad: number[] | null = null;
      let fan: [number, number][] | null = null;
      if (live) {
        const found = cavity(triangles, live.x, live.y);
        bad = found.bad;
        fan = found.edges;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      hasLayer = layer.width > 0 && layer.height > 0;
      if (hasLayer) {
        layerCtx.setTransform(1, 0, 0, 1, 0, 0);
        layerCtx.globalCompositeOperation = "source-over";
        layerCtx.clearRect(0, 0, layer.width, layer.height);
      }

      reach = Math.max(120, width * 0.11);
      reach2 = reach * reach;
      cullX0 = glyphBox.x0 - LAYER_PAD;
      cullY0 = glyphBox.y0 - LAYER_PAD;
      cullX1 = glyphBox.x1 + LAYER_PAD;
      cullY1 = glyphBox.y1 + LAYER_PAD;
      toneCount.fill(0);
      specialCount = 0;
      if (degree.length < x.length) degree = new Uint16Array(x.length * 2);
      else degree.fill(0, 0, x.length);

      // The field: hairlines across the whole hero, steady ones in one path.
      ctx.lineWidth = 1;
      ctx.lineJoin = "round";
      ctx.beginPath();
      // `bad` is ascending, so the cavity is skipped with a cursor rather than a set.
      let cursor = 0;
      let skip = bad && bad.length ? bad[0] : -1;
      for (let i = 0; i < triangles.length; i++) {
        if (i === skip) {
          skip = ++cursor < bad!.length ? bad![cursor] : -1;
          continue;
        }
        const t = triangles[i];
        if (touchesHelper(t)) continue;
        const age = t.born === undefined ? Infinity : now - t.born;
        const ofLetters = t.a < glyphPoints && t.b < glyphPoints && t.c < glyphPoints;
        addFacet(
          x[t.a], y[t.a], x[t.b], y[t.b], x[t.c], y[t.c],
          (shade[t.a] + shade[t.b] + shade[t.c]) / 3,
          Math.min(1, age / 140),
          age < FLASH_MS ? (1 - age / FLASH_MS) ** 1.6 : 0,
          ofLetters ? 1 : rest,
          t.a, t.b, t.c,
        );
      }
      if (live && fan)
        for (let k = 0; k < fan.length; k++) {
          const u = fan[k][0], v = fan[k][1];
          if (u >= helper && u < helper + 3) continue;
          if (v >= helper && v < helper + 3) continue;
          addFacet(x[u], y[u], x[v], y[v], live.x, live.y, (shade[u] + shade[v]) / 2, 1, 0, 1, u, v, -1);
        }
      ctx.strokeStyle = styles.hair;
      ctx.stroke();

      // Where several steady facets meet, their joins used to stack: put the
      // layers beyond the two the batched stroke gives back, as dots.
      for (let k = 0; k < x.length; k++) {
        const d = degree[k];
        if (d < 3) continue;
        const b = Math.min(d, MAX_DEGREE);
        const n = dotCount[b];
        dotXY[b][n] = x[k];
        dotXY[b][n + 1] = y[k];
        dotCount[b] = n + 2;
      }
      for (let b = 3; b <= MAX_DEGREE; b++) {
        const n = dotCount[b];
        if (!n) continue;
        const list = dotXY[b];
        ctx.beginPath();
        for (let i = 0; i < n; i += 2) {
          ctx.moveTo(list[i] + 0.5, list[i + 1]);
          ctx.arc(list[i], list[i + 1], 0.5, 0, Math.PI * 2);
        }
        ctx.fillStyle = styles.dots[b];
        ctx.fill();
        dotCount[b] = 0;
      }

      // Facets still appearing, or glowing, one by one.
      for (let s = 0; s < specialCount; s += SPECIAL) {
        if (!(special[s + 10] & SPECIAL_HAIR)) continue;
        const show = special[s + 6], glow = special[s + 7];
        ctx.beginPath();
        trace(ctx, special, s);
        ctx.strokeStyle =
          glow > 0.02
            ? `hsl(${colors.gold} / ${(0.07 + glow * 0.5) * show})`
            : `hsl(${colors.fg} / ${HAIR_ALPHA * show})`;
        ctx.stroke();
      }

      // The letters: the same triangles, filled, on their own layer.
      if (hasLayer) {
        let painted = false;
        layerCtx.setTransform(dpr, 0, 0, dpr, -boxX, -boxY);
        for (let b = 0; b < TONE_STEPS; b++) {
          const n = toneCount[b];
          if (!n) continue;
          painted = true;
          const list = toneTris[b];
          layerCtx.beginPath();
          for (let i = 0; i < n; i += 6) trace(layerCtx, list, i);
          layerCtx.fillStyle = styles.tones[b];
          layerCtx.fill();
        }
        layerCtx.lineWidth = 0.9;
        if (painted) {
          layerCtx.beginPath();
          for (let b = 0; b < TONE_STEPS; b++) {
            const n = toneCount[b];
            const list = toneTris[b];
            for (let i = 0; i < n; i += 6) trace(layerCtx, list, i);
          }
          layerCtx.strokeStyle = styles.seam;
          layerCtx.stroke();
        }
        for (let s = 0; s < specialCount; s += SPECIAL) {
          if (!(special[s + 10] & SPECIAL_LAYER)) continue;
          painted = true;
          const show = special[s + 6], glow = special[s + 7], tone = special[s + 8], fill = special[s + 9];
          layerCtx.beginPath();
          trace(layerCtx, special, s);
          layerCtx.fillStyle = `hsl(${colors.fg} / ${(0.74 + 0.26 * tone) * show * fill})`;
          layerCtx.fill();
          if (glow > 0.02) {
            layerCtx.fillStyle = `hsl(${colors.gold} / ${glow * 0.95 * fill})`;
            layerCtx.fill();
          }
          layerCtx.strokeStyle = `hsl(${colors.bg} / ${SEAM_ALPHA * show * fill})`;
          layerCtx.stroke();
        }

        // Cut the filled layer to the true letterforms, so the edges stay crisp.
        if (painted) {
          layerCtx.globalCompositeOperation = "destination-in";
          layerCtx.setTransform(1, 0, 0, 1, 0, 0);
          layerCtx.drawImage(stencil, 0, 0);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.drawImage(layer, boxX, boxY);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }

      if (live && fan) {
        ctx.strokeStyle = styles.goldFan;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const seen = new Set<number>();
        for (const [u, v] of fan)
          for (const k of [u, v]) {
            if (seen.has(k) || (k >= helper && k < helper + 3)) continue;
            seen.add(k);
            ctx.moveTo(live.x, live.y);
            ctx.lineTo(x[k], y[k]);
          }
        ctx.stroke();
        ctx.fillStyle = styles.gold;
        for (const k of seen) {
          ctx.beginPath();
          ctx.arc(x[k], y[k], 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(live.x, live.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pinned vertices stay marked.
      if (pinned) {
        ctx.fillStyle = styles.gold;
        for (let k = helper + 3; k < x.length; k++) {
          ctx.beginPath();
          ctx.arc(x[k], y[k], 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Each point shows as it lands.
      if (animating) {
        ctx.fillStyle = styles.gold;
        for (let k = built - 1; k >= 0; k--) {
          const index = order[k];
          const age = now - landed[index];
          if (age > DOT_MS) break;
          const life = 1 - age / DOT_MS;
          ctx.globalAlpha = life;
          ctx.beginPath();
          ctx.arc(x[index], y[index], 1.2 + 1.8 * life, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (animating) schedule();
    };

    // The host's rect is cached and only re-read after a resize or scroll, so
    // pointer moves never force layout.
    const toLocal = (event: MouseEvent) => {
      const rect = getHostRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const onMove = (event: PointerEvent) => {
      pointer = toLocal(event);
      schedule();
    };
    const onLeave = () => {
      pointer = null;
      schedule();
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") onLeave();
    };
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a, button, input, textarea")) return;
      if (!triangles.length || pinned >= MAX_PINNED) return;
      const p = toLocal(event);
      points.x.push(p.x);
      points.y.push(p.y);
      shade.push(Math.random());
      insert(triangles, points, points.x.length - 1);
      pinned++;
      report();
      schedule();
    };

    let resizeTimer = 0;
    const observer = new ResizeObserver(() => {
      invalidateRect();
      const rect = getHostRect();
      if (Math.round(rect.width) === width && Math.abs(Math.round(rect.height) - height) < 120) return;
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(build, 180);
    });
    const themeObserver = new MutationObserver(() => {
      readColors();
      schedule();
    });
    const viewObserver =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => {
              onScreen = entries[entries.length - 1].isIntersecting;
              if (onScreen) schedule();
              else pause();
            },
            { threshold: 0 },
          );
    const onVisibility = () => {
      if (document.hidden) pause();
      else schedule();
    };

    readColors();
    build();
    observer.observe(host);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    viewObserver?.observe(host);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", invalidateRect, { passive: true });
    window.addEventListener("scroll", invalidateRect, { passive: true, capture: true });
    host.addEventListener("pointerenter", invalidateRect, { passive: true });
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onLeave);
    host.addEventListener("click", onClick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(resizeTimer);
      window.clearTimeout(retryTimer);
      observer.disconnect();
      themeObserver.disconnect();
      viewObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", invalidateRect);
      window.removeEventListener("scroll", invalidateRect, { capture: true });
      host.removeEventListener("pointerenter", invalidateRect);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onLeave);
      host.removeEventListener("click", onClick);
      layer.width = 0;
      layer.height = 0;
      stencil.width = 0;
      stencil.height = 0;
    };
  }, [left, right]);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}
