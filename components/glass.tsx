"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

/**
 * A liquid-glass surface: a frosted, tinted body whose edge bends the page
 * behind it, as through the bevel of a lens, under a bright rim. The bend is
 * an SVG displacement map drawn to the surface's own size, and the frosted
 * body fades out over it through a mask drawn the same way, so there is no
 * seam between the two. Only Chromium applies SVG filters to a backdrop;
 * elsewhere the surface is frosted edge to edge (see `.glass-edge`).
 */

/** How far, in CSS pixels, the backdrop is pulled inward at the very edge. */
const BEND = 22;

type GlassMap = { href: string; mask: string; width: number; height: number };
type Drawn = { href: string; mask: string };

/**
 * Maps already drawn, by size and bevel, so a surface that remounts at a size
 * seen before (the navbar on every route change) skips the drawing and the
 * PNG encoding entirely. Oldest first, so the first key is the one to evict.
 */
const drawnMaps = new Map<string, Drawn>();
const DRAWN_MAPS_LIMIT = 24;

function cachedMap(width: number, height: number, bevel: number): Drawn | null {
  const key = `${width}x${height}x${bevel}`;
  const hit = drawnMaps.get(key);
  if (hit) {
    // Refresh its place so the maps in use are the last to be evicted.
    drawnMaps.delete(key);
    drawnMaps.set(key, hit);
    return hit;
  }
  const drawn = drawMap(width, height, bevel);
  if (!drawn) return null;
  drawnMaps.set(key, drawn);
  if (drawnMaps.size > DRAWN_MAPS_LIMIT) {
    const oldest = drawnMaps.keys().next().value;
    if (oldest !== undefined) drawnMaps.delete(oldest);
  }
  return drawn;
}

/** The displacement map, and the mask that fades the frosted body out towards the edge. */
function drawMap(width: number, height: number, bevel: number): Drawn | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(width, height);
  const fade = ctx.createImageData(width, height);
  const map = image.data, frost = fade.data;
  const radius = Math.min(width, height) / 2;
  const halfW = width / 2 - radius, halfH = height / 2 - radius;
  // The pill is symmetric across both axes: pixel i and pixel width - 1 - i sit
  // at exactly opposite offsets from the centre (half-integers, so the floats
  // are exact), with the same depth and a normal mirrored in x; likewise for
  // rows. So only the top-left quadrant is worked out, and each result is
  // written to its four mirror images. On an odd size the middle row or column
  // is its own mirror and is simply written twice with the same value.
  const quarterW = Math.ceil(width / 2), quarterH = Math.ceil(height / 2);
  for (let j = 0; j < quarterH; j++) {
    const jm = height - 1 - j;
    for (let i = 0; i < quarterW; i++) {
      const im = width - 1 - i;
      // Signed distance to the rounded outline, and the outward normal there.
      const px = i + 0.5 - width / 2, py = j + 0.5 - height / 2;
      const qx = Math.abs(px) - halfW, qy = Math.abs(py) - halfH;
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
      const outside = Math.hypot(ox, oy);
      const depth = radius - outside - Math.min(Math.max(qx, qy), 0);
      let nx = 0, ny = 0;
      if (outside > 0) {
        nx = (ox / outside) * Math.sign(px);
        ny = (oy / outside) * Math.sign(py);
      } else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);
      // The slope of a rounded bevel: steep at the edge, flat by `bevel` pixels in.
      const t = Math.min(1, Math.max(0, 1 - depth / bevel));
      const bend = 1 - Math.sqrt(1 - t * t);
      // Mirroring negates the normal, and negation is exact, so the mirrored
      // channel is the same expression with the sign flipped.
      const sx = nx * bend * 127.5, sy = ny * bend * 127.5;
      const red = Math.round(127.5 - sx), redMirror = Math.round(127.5 + sx);
      const green = Math.round(127.5 - sy), greenMirror = Math.round(127.5 + sy);
      // Frost: none in the outer third of the bevel, full a little past it.
      const f = Math.min(1, Math.max(0, (depth - bevel * 0.3) / (bevel * 0.9)));
      const alpha = Math.round(f * f * (3 - 2 * f) * 255);

      const top = j * width, bottom = jm * width;
      let k = (top + i) * 4;
      map[k] = red; map[k + 1] = green; map[k + 2] = 128; map[k + 3] = 255; frost[k + 3] = alpha;
      k = (top + im) * 4;
      map[k] = redMirror; map[k + 1] = green; map[k + 2] = 128; map[k + 3] = 255; frost[k + 3] = alpha;
      k = (bottom + i) * 4;
      map[k] = red; map[k + 1] = greenMirror; map[k + 2] = 128; map[k + 3] = 255; frost[k + 3] = alpha;
      k = (bottom + im) * 4;
      map[k] = redMirror; map[k + 1] = greenMirror; map[k + 2] = 128; map[k + 3] = 255; frost[k + 3] = alpha;
    }
  }
  ctx.putImageData(image, 0, 0);
  const href = canvas.toDataURL();
  ctx.putImageData(fade, 0, 0);
  const mask = canvas.toDataURL();
  canvas.width = 0;
  canvas.height = 0;
  return { href, mask };
}

type Props = {
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
};

export function Glass({ className = "", style, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const id = `glass-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [map, setMap] = useState<GlassMap | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // WebKit and Gecko accept the syntax but do not bend the backdrop.
    const chromium = /Chrome\/|Chromium\//.test(navigator.userAgent) && !/Edg\/1[0-7]\./.test(navigator.userAgent);
    if (!chromium) return;

    const reducedTransparency = window.matchMedia("(prefers-reduced-transparency: reduce)");
    let timer = 0;
    let frame = 0;
    let lastWidth = 0;
    let lastHeight = 0;
    let lastBevel = 0;

    const build = () => {
      if (reducedTransparency.matches) {
        lastWidth = 0;
        lastHeight = 0;
        lastBevel = 0;
        setMap(null);
        return;
      }
      const width = element.offsetWidth, height = element.offsetHeight;
      if (!width || !height) return;
      const bevel = Math.max(1, parseFloat(getComputedStyle(element).getPropertyValue("--glass-bevel")) || 12);
      if (width === lastWidth && height === lastHeight && bevel === lastBevel) return;
      lastWidth = width;
      lastHeight = height;
      lastBevel = bevel;
      const drawn = cachedMap(width, height, bevel);
      if (drawn) setMap({ ...drawn, width, height });
    };

    const observer = new ResizeObserver(() => {
      if (reducedTransparency.matches) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(build, 80);
    });

    // The first build waits a frame, so drawing and PNG-encoding the map never
    // holds up hydration; a later remount at a known size is a cache hit.
    frame = window.requestAnimationFrame(build);
    observer.observe(element);
    reducedTransparency.addEventListener("change", build);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      observer.disconnect();
      reducedTransparency.removeEventListener("change", build);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`glass-pill ${className}`}
      data-refract={map ? "" : undefined}
      style={
        map
          ? ({ ...style, "--glass-refract": `url(#${id})`, "--glass-mask": `url("${map.mask}")` } as CSSProperties)
          : style
      }
    >
      {map && (
        <svg className="glass-defs" width="0" height="0" aria-hidden="true">
          <filter
            id={id}
            x="0"
            y="0"
            width={map.width}
            height={map.height}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage href={map.href} x="0" y="0" width={map.width} height={map.height} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={BEND * 2} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <span className="glass-edge" aria-hidden="true" />
      <span className="glass-body" aria-hidden="true" />
      <span className="glass-rim" aria-hidden="true" />
      {children}
    </div>
  );
}
