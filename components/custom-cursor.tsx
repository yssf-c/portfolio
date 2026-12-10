"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useSpring, useMotionValue } from "framer-motion";

const HOVERABLE_SELECTOR = "a, button, .cursor-pointer";

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const visibleRef = useRef(false);
  const hoveringRef = useRef(false);
  // The last element the pointer was over: while it stays the same, so does
  // whether it sits inside something hoverable, and the ancestor walk is skipped.
  const lastTargetRef = useRef<EventTarget | null>(null);
  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);

  // Smooth spring animation for the following circle
  const springConfig = { damping: 20, stiffness: 150 };
  const cursorXSpring = useSpring(cursorX, springConfig);
  const cursorYSpring = useSpring(cursorY, springConfig);

  useEffect(() => {
    // Only a real mouse gets the custom cursor; touch and pen-only devices
    // never attach the move listeners.
    const pointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

    const sync = () => {
      const next = pointerQuery.matches;
      setEnabled(next);
      if (!next) {
        visibleRef.current = false;
        hoveringRef.current = false;
        lastTargetRef.current = null;
        setIsVisible(false);
        setIsHovering(false);
      }
    };

    sync();
    pointerQuery.addEventListener("change", sync);
    return () => pointerQuery.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const handlePointerMove = (e: PointerEvent) => {
      // A touchscreen laptop also reports touches and pens: hide the dot for
      // those rather than dragging it to wherever the finger lands.
      if (e.pointerType !== "mouse") {
        handleMouseLeave();
        return;
      }
      cursorX.set(e.clientX);
      cursorY.set(e.clientY);

      if (!visibleRef.current) {
        visibleRef.current = true;
        setIsVisible(true);
      }

      const target = e.target;
      if (target === lastTargetRef.current) return;
      lastTargetRef.current = target;
      const hoverable =
        target instanceof Element && target.closest(HOVERABLE_SELECTOR) !== null;
      if (hoverable !== hoveringRef.current) {
        hoveringRef.current = hoverable;
        setIsHovering(hoverable);
      }
    };

    const handleMouseEnter = () => {
      if (!visibleRef.current) {
        visibleRef.current = true;
        setIsVisible(true);
      }
    };

    const handleMouseLeave = () => {
      lastTargetRef.current = null;
      if (visibleRef.current) {
        visibleRef.current = false;
        setIsVisible(false);
      }
      if (hoveringRef.current) {
        hoveringRef.current = false;
        setIsHovering(false);
      }
    };

    // A tap that doesn't move fires no pointermove: hide on the press too.
    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") handleMouseLeave();
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    document.addEventListener("mouseenter", handleMouseEnter, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave, { passive: true });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("mouseenter", handleMouseEnter);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [enabled, cursorX, cursorY]);

  if (!enabled) return null;

  return (
    <motion.div
      className="portfolio-custom-cursor fixed top-0 left-0 pointer-events-none z-[9999]"
      style={{
        x: cursorXSpring,
        y: cursorYSpring,
        mixBlendMode: "difference",
        willChange: "transform",
      }}
      aria-hidden="true"
    >
      <motion.div
        className="h-10 w-10 rounded-full bg-white"
        style={{
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          scale: isHovering ? 1 : 0.3,
          opacity: isVisible ? 1 : 0,
        }}
        transition={{
          scale: { type: "spring", damping: 20, stiffness: 300 },
          opacity: { duration: 0.2 },
        }}
      />
    </motion.div>
  );
}
