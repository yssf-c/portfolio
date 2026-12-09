"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
};
const pageVisible = () => document.visibilityState !== "hidden";
const serverVisible = () => true;

/**
 * True while `el` intersects the viewport and the tab is in the foreground.
 * Timers gate on this so a figure stops ticking offscreen or in a background
 * tab, and picks up from the same step when it comes back. Pass the element
 * from a `useState` callback ref, since most figures mount their real element
 * only once their data arrives.
 */
export function useOnScreen(el: Element | null) {
  const [inView, setInView] = useState(false);
  const visible = useSyncExternalStore(subscribe, pageVisible, serverVisible);
  useEffect(() => {
    if (!el) return;
    // Several entries can arrive in one callback; the last is the current state.
    const observer = new IntersectionObserver((entries) =>
      setInView(entries[entries.length - 1].isIntersecting),
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      setInView(false);
    };
  }, [el]);
  return inView && visible;
}

/** Latches true once `el` comes within `margin` of the viewport. */
export function useNearViewport(el: Element | null, margin = "1200px") {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!el || near) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: margin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [el, near, margin]);
  return near;
}
