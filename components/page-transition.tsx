"use client";

import { useEffect } from "react";

/**
 * In-page links (the footer's "Back to top", links in the guide's answers) glide
 * to their section. Links that handle themselves, like the navbar's, call
 * preventDefault and are left alone. The entry goes through history.pushState,
 * which Next.js tags with its router state; a native fragment jump would leave
 * an untagged entry that Back can't restore after visiting another page.
 */
function useSmoothAnchors() {
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest?.('a[href^="#"]');
      const href = anchor?.getAttribute("href");
      if (!href || href === "#") return;
      const element = document.getElementById(decodeURIComponent(href.slice(1)));
      if (!element) return;
      e.preventDefault();
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      element.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth" });
      if (window.location.hash !== href) window.history.pushState(null, "", href);
    };

    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);
}

/**
 * The page opens under a curtain that lifts off it. The curtain is CSS (see
 * .page-transition in app/home.css), so it runs from the first paint without
 * waiting on scripts, and the page under it is painted from the start.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  useSmoothAnchors();

  return (
    <>
      <div className="page-transition" aria-hidden="true" />
      {children}
    </>
  );
}
