"use client";

import { useState, useEffect, useId, useRef, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  Home,
  UserRound,
  GraduationCap,
  BriefcaseBusiness,
  FolderGit2,
  NotebookPen,
} from "lucide-react";
import { Glass } from "@/components/glass";

const navLinks = [
  { href: "#home", label: "HOME", arabic: "الرئيسية", icon: Home },
  { href: "#about", label: "INFO", arabic: "معلومات", icon: UserRound },
  {
    href: "#education",
    label: "EDUCATION",
    arabic: "تعليم",
    icon: GraduationCap,
  },
  {
    href: "#experience",
    label: "EXPERIENCE",
    arabic: "خبرة",
    icon: BriefcaseBusiness,
  },
  { href: "#work", label: "WORKS", arabic: "أعمال", icon: FolderGit2 },
  { href: "#blog", label: "BLOG", arabic: "مقالات", icon: NotebookPen },
];
const sections = navLinks.map((link) => link.href.slice(1));

const subscribeNever = () => () => {};

/**
 * Light or dark, nothing in between. Until it is first pressed the site
 * follows the system; pressing it back to what the system prefers hands
 * control back, so a later change of the system setting is still followed.
 */
function ThemeToggle({ className = "" }: { className?: string }) {
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  const { resolvedTheme, systemTheme, setTheme } = useTheme();
  const maskId = `theme-icon-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const next = resolvedTheme === "dark" ? "light" : "dark";

  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    const apply = () => {
      setTheme(next === systemTheme ? "system" : next);
    };
    if (!("startViewTransition" in document) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply();
      return;
    }

    // The new theme opens out from the button, like ink from a drop.
    const box = event.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.classList.add("theme-switching");
    const transition = document.startViewTransition(() => {
      flushSync(apply);
      // The snapshot is taken as soon as this returns, so the class has to be on by then.
      root.classList.toggle("dark", next === "dark");
      root.classList.toggle("light", next === "light");
    });
    transition.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 700, easing: "cubic-bezier(0.3, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
    transition.finished.finally(() => root.classList.remove("theme-switching"));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={`theme-toggle ${className}`}
      aria-label={mounted ? `Switch to ${next} theme` : "Switch theme"}
      title={mounted ? `Switch to ${next} theme` : undefined}
    >
      {/* A sun whose disc grows and is bitten into a crescent; drawn from the theme class, so it is right before hydration. */}
      <svg className="theme-icon" viewBox="0 0 24 24" aria-hidden="true">
        <mask id={maskId}>
          <rect width="24" height="24" fill="#fff" />
          <circle className="theme-icon-bite" cx="12" cy="12" r="7.2" fill="#000" />
        </mask>
        <g mask={`url(#${maskId})`}>
          <circle className="theme-icon-disc" cx="12" cy="12" r="8.2" />
        </g>
        <g className="theme-icon-rays">
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="12" y1="1.6" x2="12" y2="3.9" transform={`rotate(${i * 45} 12 12)`} />
          ))}
        </g>
      </svg>
    </button>
  );
}

const EASE = [0.16, 1, 0.3, 1] as const;

export function Navbar() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sectionInView, setSectionInView] = useState("home");
  const [hovered, setHovered] = useState<string | null>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const openedFromKeyboard = useRef(false);

  // Away from the home page, the link a page belongs under stays lit.
  const activeSection = isHome
    ? sectionInView
    : pathname.startsWith("/blog")
      ? "blog"
      : pathname.startsWith("/projects")
        ? "work"
        : "";
  const here = navLinks.find((link) => link.href.slice(1) === activeSection && activeSection !== "home");

  // At most once a frame while scrolling: whether the pill has left the top, and how far down the page is.
  // The page's height is measured only when it changes, so scrolling never forces a layout.
  useEffect(() => {
    let frame = 0;
    let scrollRange = 0;
    let scrolledNow: boolean | null = null;
    let lastProgress = "";

    const measure = () => {
      scrollRange = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    };
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const past = y > 50;
      if (past !== scrolledNow) {
        scrolledNow = past;
        setScrolled(past);
      }

      // How far down the page: the gold line along the foot of the pill.
      const read = scrollRange > 0 ? Math.min(1, Math.max(0, y / scrollRange)) : 0;
      const value = read.toFixed(4);
      if (value !== lastProgress) {
        lastProgress = value;
        progressRef.current?.style.setProperty("--nav-progress", value);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const remeasure = () => {
      measure();
      schedule();
    };

    measure();
    schedule();
    const observer = new ResizeObserver(remeasure);
    observer.observe(document.documentElement);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
    };
  }, [pathname]);

  // On the home page, the section under the pill: an observer watches a 1px line 120px down,
  // so scrolling never has to measure the sections.
  useEffect(() => {
    if (!isHome) return;

    const elements = sections
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (!elements.length) return;

    const intersecting = new Set<string>();
    let observer: IntersectionObserver | null = null;
    let observedHeight = 0;

    const attach = () => {
      // The viewport the observer measures against, which leaves out any horizontal scrollbar.
      const height = document.documentElement.clientHeight;
      if (height === observedHeight && observer) return;
      observedHeight = height;
      observer?.disconnect();
      intersecting.clear();

      const top = Math.min(120, Math.floor(height / 2));
      const bottom = Math.max(0, height - top - 1);
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) intersecting.add(entry.target.id);
            else intersecting.delete(entry.target.id);
          }
          // The section under the pill; none once the page is past the last one listed.
          let current = "";
          for (const id of sections) {
            if (intersecting.has(id)) current = id;
          }
          setSectionInView(current);
        },
        { rootMargin: `-${top}px 0px -${bottom}px 0px`, threshold: 0 },
      );

      for (const el of elements) observer.observe(el);
    };

    attach();
    window.addEventListener("resize", attach, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", attach);
    };
  }, [isHome]);

  // The open menu holds the keyboard: Tab cycles through the pill above it and its links,
  // and Escape closes it and hands focus back to the menu button.
  useEffect(() => {
    if (!mobileMenuOpen) return;

    // Opened from the keyboard, focus steps into the menu; a tap leaves it where it was.
    const focusFrame = requestAnimationFrame(() => {
      if (openedFromKeyboard.current) sheetRef.current?.querySelector<HTMLElement>("a[href]")?.focus();
    });

    const closeMenuAbovePhone = () => {
      if (window.innerWidth >= 640) setMobileMenuOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;

      // What can be reached while the menu covers the page; links hidden on a phone are skipped.
      const focusables = [headerRef.current, sheetRef.current]
        .flatMap((root) => [...(root?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? [])])
        .filter((el) => el.getClientRects().length > 0);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const index = focusables.indexOf(document.activeElement as HTMLElement);

      if (event.shiftKey ? index <= 0 : index === -1 || index === focusables.length - 1) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };

    window.addEventListener("resize", closeMenuAbovePhone);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(focusFrame);
      window.removeEventListener("resize", closeMenuAbovePhone);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!isHome || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    const targetId = href.replace("#", "");
    const element = document.getElementById(targetId);

    if (element) {
      element.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      window.history.pushState(null, "", href);
    }

    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* A floating glass pill; the lens under the current section slides between links */}
      <header ref={headerRef} className="nav-shell" data-scrolled={scrolled ? "" : undefined}>
        <Glass className="nav-pill">
          <span ref={progressRef} className="nav-pill-progress" aria-hidden="true" />
          <Link href="/" className="nav-pill-logo">
            YCAY
          </Link>

          {/* On a phone, where the links are behind the menu, the pill names the section instead */}
          <span className="nav-pill-here" aria-hidden="true">
            <AnimatePresence mode="wait" initial={false}>
              {here && (
                <motion.span
                  key={here.href}
                  initial={{ y: "60%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "-60%", opacity: 0 }}
                  transition={{ duration: 0.28, ease: EASE }}
                >
                  {here.label}
                </motion.span>
              )}
            </AnimatePresence>
          </span>

          <nav className="nav-pill-links" aria-label="Primary navigation" onPointerLeave={() => setHovered(null)}>
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = activeSection === link.href.replace("#", "");

              return (
                <a
                  key={link.href}
                  href={isHome ? link.href : `/${link.href}`}
                  onClick={(e) => handleNavClick(e, link.href)}
                  className="nav-pill-link"
                  data-active={isActive ? "" : undefined}
                  aria-current={isActive ? (isHome ? "location" : "page") : undefined}
                  aria-label={link.label}
                  title={link.label}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(link.href)}
                >
                  {hovered === link.href && !isActive && (
                    <motion.span
                      layoutId="nav-hover"
                      className="nav-pill-hover"
                      transition={{ type: "spring", stiffness: 520, damping: 40 }}
                    />
                  )}
                  {isActive && (
                    <motion.span
                      layoutId="nav-lens"
                      className="nav-pill-lens"
                      transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.9 }}
                    />
                  )}
                  <Icon className="nav-pill-icon" aria-hidden="true" />
                  {/* Under the pointer a label rolls over to its Arabic */}
                  <span className="nav-pill-label">
                    <span className="nav-pill-word">{link.label}</span>
                    <span className="nav-pill-word nav-pill-word-ar" lang="ar" dir="rtl" aria-hidden="true">
                      {link.arabic}
                    </span>
                  </span>
                </a>
              );
            })}

            <a
              href="/data/resume.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="nav-pill-link"
              aria-label="CV"
              title="CV"
              onPointerEnter={(e) => e.pointerType === "mouse" && setHovered("cv")}
            >
              {hovered === "cv" && (
                <motion.span
                  layoutId="nav-hover"
                  className="nav-pill-hover"
                  transition={{ type: "spring", stiffness: 520, damping: 40 }}
                />
              )}
              <FileText className="nav-pill-icon nav-pill-icon-always" aria-hidden="true" />
              <span className="nav-pill-label">
                <span className="nav-pill-word">CV</span>
                <span className="nav-pill-word nav-pill-word-ar" lang="ar" dir="rtl" aria-hidden="true">
                  السيرة
                </span>
              </span>
            </a>
          </nav>

          <span className="nav-pill-rule" aria-hidden="true" />
          <ThemeToggle className="nav-pill-button" />
          <button
            ref={menuButtonRef}
            type="button"
            onClick={(event) => {
              openedFromKeyboard.current = event.detail === 0;
              setMobileMenuOpen(!mobileMenuOpen);
            }}
            className="nav-pill-button nav-pill-menu"
            data-open={mobileMenuOpen ? "" : undefined}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuOpen ? "nav-sheet" : undefined}
          >
            {/* Two bars that cross when the menu is open */}
            <span className="nav-pill-bars" aria-hidden="true">
              <i />
              <i />
            </span>
          </button>
        </Glass>
      </header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="nav-sheet"
            ref={sheetRef}
            role="dialog"
            aria-label="Site menu"
            className="nav-sheet"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <nav className="nav-sheet-links" aria-label="Menu">
              {[...navLinks, { href: "/data/resume.pdf", label: "CV", arabic: "السيرة" }].map((link, index) => {
                const external = !link.href.startsWith("#");
                const isActive = !external && activeSection === link.href.slice(1);
                return (
                  <motion.a
                    key={link.href}
                    href={external ? link.href : isHome ? link.href : `/${link.href}`}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noopener noreferrer" : undefined}
                    onClick={external ? undefined : (e) => handleNavClick(e, link.href)}
                    className="nav-sheet-link"
                    data-active={isActive ? "" : undefined}
                    aria-current={isActive ? (isHome ? "location" : "page") : undefined}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 12, transition: { duration: 0.2 } }}
                    transition={{ duration: 0.6, ease: EASE, delay: 0.05 + index * 0.05 }}
                  >
                    <span>{link.label}</span>
                    <span className="font-arabic" lang="ar" dir="rtl" aria-hidden="true">
                      {link.arabic}
                    </span>
                  </motion.a>
                );
              })}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
