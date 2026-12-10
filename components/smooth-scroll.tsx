"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/** A frame at 60fps, the step Lenis is handed when it wakes after a rest. */
const FRAME_MS = 1000 / 60;
/** How long the loop keeps ticking after the last input, so a gesture's first frames are never missed. */
const LINGER_MS = 180;

/** Eases wheel scrolling on the page it is mounted on. Touch and reduced-motion visitors keep native scrolling. */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Lenis only eases wheel input, so a touch-only device would run its
    // per-frame loop for nothing.
    if (!window.matchMedia("(any-pointer: fine)").matches) return;
    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, allowNestedScroll: true });

    // The loop only runs while there is something to ease: it wakes on input
    // and goes back to sleep once the scroll has settled, or the tab is hidden.
    let frame = 0;
    let ticking = false;
    let lastActivity = performance.now();

    const tick = (time: number) => {
      frame = 0;
      if (document.hidden) return;
      // After a rest Lenis would see the whole idle gap as one frame and jump
      // straight to its target; hand it a single frame's step instead.
      if (time - lenis.time > 4 * FRAME_MS) lenis.time = time - FRAME_MS;
      ticking = true;
      try {
        lenis.raf(time);
      } finally {
        ticking = false;
      }
      const busy =
        Boolean(lenis.isScrolling) ||
        Math.abs(lenis.velocity) > 0.001 ||
        Math.abs(lenis.targetScroll - lenis.animatedScroll) > 0.1 ||
        time - lastActivity < LINGER_MS;
      if (busy && !frame) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (ticking) return;
      lastActivity = performance.now();
      if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        return;
      }
      wake();
    };

    const offVirtual = lenis.on("virtual-scroll", wake);
    const offScroll = lenis.on("scroll", wake);
    const passive = { passive: true } as const;
    const windowEvents = ["wheel", "scroll", "keydown", "pointerdown", "resize"] as const;
    for (const type of windowEvents) window.addEventListener(type, wake, passive);
    document.addEventListener("visibilitychange", onVisibility);
    wake();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      offVirtual();
      offScroll();
      for (const type of windowEvents) window.removeEventListener(type, wake);
      document.removeEventListener("visibilitychange", onVisibility);
      lenis.destroy();
    };
  }, []);

  return null;
}
