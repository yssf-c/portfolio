"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/** Eases wheel scrolling on the page it is mounted on. Touch and reduced-motion visitors keep native scrolling. */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Lenis only eases wheel input, so a touch-only device would run its
    // per-frame loop for nothing.
    if (!window.matchMedia("(any-pointer: fine)").matches) return;
    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, allowNestedScroll: true });
    let frame = requestAnimationFrame(function tick(time: number) {
      lenis.raf(time);
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, []);

  return null;
}
