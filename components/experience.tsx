"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useInView } from "framer-motion";
import { ArrowUpRight, Plus } from "lucide-react";
import { CITATION_REVEAL_EVENT } from "@/components/citation-focus";
import { roles, type Role, type YearMonth } from "@/lib/profile-data";

const RULER_START = 2022;
const RULER_MONTHS = 5 * 12; // Jan 2022 → Jan 2027
const toPct = ([y, m]: YearMonth) =>
  Math.min(100, Math.max(0, (((y - RULER_START) * 12 + m) / RULER_MONTHS) * 100));

// The page is prerendered, so read the clock after mount; a render-time Date would
// hydrate against the build date.
export function useNow(fallback: YearMonth): YearMonth {
  const [now, setNow] = useState(fallback);
  useEffect(() => {
    const d = new Date();
    setNow([d.getFullYear(), d.getMonth() + d.getDate() / 31]);
  }, []);
  return now;
}

// Greedy lane packing so overlapping roles stack instead of colliding.
function packLanes(items: Role[], now: YearMonth) {
  const sorted = [...items].sort((a, b) => toPct(a.start) - toPct(b.start));
  const laneEnds: number[] = [];
  const lanes = new Map<string, number>();
  for (const r of sorted) {
    const s = toPct(r.start);
    let lane = laneEnds.findIndex((end) => end <= s);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = toPct(r.end ?? now);
    lanes.set(r.id, lane);
  }
  return { lanes, count: laneEnds.length };
}

// Pull numbers out of plain text so the impact reads at a glance.
function Emphasize({ text }: { text: string }) {
  const parts = text.split(/(\d+%|\d+×|\$[\d.]+M\+)/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <span key={i} className="font-medium text-foreground">
            {p}
          </span>
        ) : (
          p
        ),
      )}
    </>
  );
}

// Bullets are plain data with a little inline markup: **bold** and [label](url).
function Bullet({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((part, i) => {
        const strong = part.match(/^\*\*([^*]+)\*\*$/);
        if (strong)
          return (
            <strong key={i} className="font-medium text-foreground">
              {strong[1]}
            </strong>
          );
        const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link)
          return (
            <a
              key={i}
              href={link[2]}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[hsl(var(--gold))] underline decoration-[hsl(var(--gold))]/30 underline-offset-4 transition-colors hover:text-foreground"
            >
              {link[1]}
            </a>
          );
        return <Emphasize key={i} text={part} />;
      })}
    </>
  );
}

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

function SectionTitle() {
  const ref = useRef<HTMLHeadingElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const ease = [0.55, 0.45, 0.16, 1] as const;

  return (
    <h2 ref={ref} className="mb-16 flex items-center md:mb-24" aria-label="Experience">
      <motion.span
        initial={{ opacity: 0, x: -50 }}
        animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: -50 }}
        transition={{ duration: 1, ease }}
        className="text-section font-light text-foreground"
      >
        EX
      </motion.span>
      <motion.span
        initial={{ opacity: 0, scale: 0.8 }}
        animate={isInView ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.8 }}
        transition={{ duration: 0.8, delay: 0.2, ease }}
        className="mx-2 flex flex-col items-center md:mx-4"
        aria-hidden="true"
      >
        <span className="arabic-bracket text-lg md:text-xl">「</span>
        <span className="font-arabic text-xl text-[hsl(var(--gold))] md:text-3xl" lang="ar" dir="rtl">
          خبرة
        </span>
        <span className="arabic-bracket text-lg md:text-xl">」</span>
      </motion.span>
      <motion.span
        initial={{ opacity: 0, x: 50 }}
        animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: 50 }}
        transition={{ duration: 1, ease }}
        className="text-section font-light text-foreground"
      >
        P
      </motion.span>
    </h2>
  );
}

function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`font-mono text-[11px] uppercase tracking-[0.18em] text-[hsl(var(--foreground-muted))] ${className}`}
    >
      {children}
    </span>
  );
}

function LiveDot() {
  return (
    <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[hsl(var(--gold))] opacity-70" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[hsl(var(--gold))]" />
    </span>
  );
}

function CompanyLink({ role }: { role: Role }) {
  return (
    <a
      href={role.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex items-center gap-1 text-[hsl(var(--gold))] transition-colors hover:text-foreground"
    >
      {role.company}
      <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
    </a>
  );
}

function Bullets({ role }: { role: Role }) {
  return (
    <div className="space-y-8">
      {role.groups.map((g, gi) => (
        <div key={gi}>
          {g.name && (
            <div className="mb-4 flex items-baseline gap-3">
              <span className="font-mono text-[10px] tracking-[0.18em] text-[hsl(var(--gold))]">
                {String.fromCharCode(65 + gi)}
              </span>
              <h4 className="text-sm tracking-wide text-foreground">{g.name}</h4>
            </div>
          )}
          <ul className="space-y-3">
            {g.bullets.map((b, bi) => (
              <li
                key={bi}
                className="relative pl-6 text-sm leading-relaxed text-[hsl(var(--foreground-muted))] before:absolute before:left-0 before:top-[0.7em] before:h-px before:w-3 before:bg-[hsl(var(--foreground-faint))]"
              >
                <Bullet text={b} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Stack({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((t) => (
        <li
          key={t}
          className="rounded-full border border-border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[hsl(var(--foreground-soft))]"
        >
          {t}
        </li>
      ))}
    </ul>
  );
}

/** The headline number of a role, counted up the first time it is seen. */
function Metric({ metric }: { metric: NonNullable<Role["metric"]> }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-12% 0px" });
  const match = metric.value.match(/^(\D*)(\d+)(.*)$/);
  const target = match ? Number(match[2]) : 0;
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (!isInView || !match || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / 1100);
      setShown(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // The value is fixed data; only coming into view starts the count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInView]);

  return (
    <div ref={ref} className="xp-metric">
      <div className="xp-metric-value" aria-label={metric.value}>
        {match && shown !== null ? `${match[1]}${shown}${match[3]}` : metric.value}
      </div>
      <Eyebrow className="mt-2 block text-[10px]">{metric.label}</Eyebrow>
    </div>
  );
}

/** What was done in a role, folded away until asked for (or cited by the site guide). */
function RoleDetails({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const count = role.groups.reduce((total, group) => total + group.bullets.length, 0);

  useEffect(() => {
    const reveal = (event: Event) => {
      if ((event as CustomEvent<{ id: string }>).detail?.id === `xp-${role.id}`) setOpen(true);
    };
    window.addEventListener(CITATION_REVEAL_EVENT, reveal);
    return () => window.removeEventListener(CITATION_REVEAL_EVENT, reveal);
  }, [role.id]);

  return (
    <div className="xp-details" data-open={open ? "" : undefined}>
      <button
        type="button"
        className="xp-details-toggle"
        aria-expanded={open}
        aria-controls={`xp-details-${role.id}`}
        onClick={() => setOpen(!open)}
      >
        <span className="xp-details-plus">
          <Plus aria-hidden="true" />
        </span>
        <span>{open ? "Hide the details" : "What I did"}</span>
        {!open && <span className="xp-details-count">{String(count).padStart(2, "0")}</span>}
      </button>
      <div id={`xp-details-${role.id}`} className="xp-details-body" inert={!open}>
        <div>
          <div className="max-w-2xl pt-8">
            <Bullets role={role} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sticky index + mini timeline + reader
// ---------------------------------------------------------------------------

function MiniTimeline({
  active,
  onSelect,
  title = "Timeline",
}: {
  active: string;
  onSelect: (id: string) => void;
  title?: ReactNode;
}) {
  const now = useNow([2026, 9]);
  const nowPct = toPct(now);
  const { lanes, count } = packLanes(roles, now);
  const role = roles.find((r) => r.id === active)!;
  const from = toPct(role.start);
  const to = toPct(role.end ?? now);
  const LANE_H = 8;
  const GAP = 6;
  const HIT_OUTSET = 8;
  const ease = [0.55, 0.45, 0.16, 1] as const;

  return (
    <div className="select-none">
      <div className="flex items-baseline justify-between">
        <Eyebrow className="text-[10px] text-[hsl(var(--foreground-subtle))]">{title}</Eyebrow>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={active}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.25 }}
            className="font-mono text-[10px] tracking-wider text-[hsl(var(--gold))]"
          >
            {role.period}
          </motion.span>
        </AnimatePresence>
      </div>

      <div className="relative mt-4">
        {/* Active span band */}
        <motion.div
          className="pointer-events-none absolute -bottom-2 -top-2 bg-[hsl(var(--gold))]/10"
          initial={false}
          animate={{ left: `${from}%`, width: `${to - from}%` }}
          transition={{ duration: 0.6, ease }}
        />

        <div className="relative" style={{ height: count * LANE_H + (count - 1) * GAP }}>
          {roles.map((r) => {
            const left = toPct(r.start);
            const width = toPct(r.end ?? now) - left;
            const on = r.id === active;
            const lane = lanes.get(r.id)!;
            // The bar is 8px tall; an invisible band above and below it takes the tap, reaching
            // halfway into the gap between lanes and further out past the first and last lane.
            const hitArea = {
              "--hit-top": `-${lane === 0 ? HIT_OUTSET : GAP / 2}px`,
              "--hit-bottom": `-${lane === count - 1 ? HIT_OUTSET : GAP / 2}px`,
            } as CSSProperties;
            return (
              <button
                key={r.id}
                type="button"
                aria-label={`${r.short}, ${r.period}`}
                onClick={() => onSelect(r.id)}
                className={`absolute transition-[background-color,box-shadow] duration-500 before:absolute before:inset-x-0 before:top-[var(--hit-top)] before:bottom-[var(--hit-bottom)] before:content-[''] ${
                  on
                    ? "bg-[hsl(var(--gold))] shadow-[0_0_12px_hsl(var(--gold)/0.6)]"
                    : "bg-[hsl(var(--foreground-faint))]/40 hover:bg-[hsl(var(--foreground-faint))]"
                }`}
                style={{
                  ...hitArea,
                  top: lane * (LANE_H + GAP),
                  height: LANE_H,
                  left: `calc(${left}% + 1px)`,
                  width: `calc(${width}% - 2px)`,
                }}
              />
            );
          })}
          <div
            className="pointer-events-none absolute -bottom-2 -top-2 w-px bg-foreground"
            style={{ left: `${nowPct}%` }}
          />
        </div>
      </div>

      <div className="relative mt-4 h-4 border-t border-border">
        {Array.from({ length: 6 }, (_, i) => RULER_START + i).map((y) => {
          const pct = toPct([y, 0]);
          const lit = pct >= from - 0.01 && pct <= to + 0.01;
          return (
            <span
              key={y}
              className={`absolute top-1.5 -translate-x-1/2 font-mono text-[10px] tracking-wider transition-colors duration-500 first:translate-x-0 last:-translate-x-full ${
                lit ? "text-[hsl(var(--gold))]" : "text-[hsl(var(--foreground-faint))]"
              }`}
              style={{ left: `${pct}%` }}
            >
              &apos;{String(y).slice(2)}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function IndexReader() {
  const [active, setActive] = useState(roles[0].id);
  const activeRef = useRef(active);
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Where each role starts on the page, measured only when the layout changes,
    // so scrolling compares numbers instead of asking the browser for boxes.
    let roleTops: number[] = [];
    let frame = 0;

    // The active role is the last one whose top has crossed 40% of the viewport.
    const update = () => {
      frame = 0;
      const line = window.scrollY + window.innerHeight * 0.4;
      let current = roles[0].id;
      roles.forEach((r, i) => {
        if (roleTops[i] <= line) current = r.id;
      });
      if (current !== activeRef.current) {
        activeRef.current = current;
        setActive(current);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const readTops = () => {
      const scrollY = window.scrollY;
      roleTops = roles.map((r) => {
        const el = refs.current[r.id];
        return el ? el.getBoundingClientRect().top + scrollY : Infinity;
      });
    };
    const measure = () => {
      readTops();
      schedule();
    };

    readTops();
    update();
    // Opening a role's details, or anything above the section changing height, moves the roles below it.
    const observer = new ResizeObserver(measure);
    observer.observe(document.documentElement);
    if (listRef.current) observer.observe(listRef.current);
    for (const r of roles) {
      const el = refs.current[r.id];
      if (el) observer.observe(el);
    }
    document.fonts?.ready.then(measure).catch(() => {});
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <>
      <SectionTitle />
      <div className="grid gap-12 md:grid-cols-[260px_1fr] md:gap-20">
        <nav className="hidden md:block">
          <ol className="sticky top-28 space-y-1">
            {roles.map((r, i) => {
              const on = active === r.id;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() =>
                      refs.current[r.id]?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                    className="group relative flex w-full items-baseline gap-4 py-3 pl-5 text-left"
                  >
                    <span
                      className={`absolute left-0 top-0 h-full w-px transition-colors duration-300 ${
                        on ? "bg-[hsl(var(--gold))]" : "bg-border"
                      }`}
                    />
                    <span
                      className={`font-mono text-[11px] tabular-nums transition-colors ${
                        on ? "text-[hsl(var(--gold))]" : "text-[hsl(var(--foreground-faint))]"
                      }`}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="flex-1">
                      <span
                        className={`block text-sm transition-colors ${
                          on ? "text-foreground" : "text-[hsl(var(--foreground-muted))] group-hover:text-foreground"
                        }`}
                      >
                        {r.short}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] tracking-wider text-[hsl(var(--foreground-subtle))]">
                        {r.start[0]} — {r.end ? r.end[0] : "now"}
                      </span>
                    </span>
                    {!r.end && <LiveDot />}
                  </button>
                </li>
              );
            })}
            <li className="pt-8">
              <MiniTimeline
                active={active}
                onSelect={(id) =>
                  refs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
              />
            </li>
          </ol>
        </nav>

        <div ref={listRef}>
          {/* Mobile: the sidebar is hidden, so pin the timeline above the roles */}
          <div className="sticky top-[60px] z-10 -mx-6 mb-10 border-b border-border bg-background/85 px-6 py-4 backdrop-blur-md md:hidden">
            <MiniTimeline
              active={active}
              onSelect={(id) =>
                refs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              title={
                <>
                  <span className="text-[hsl(var(--gold))]">
                    {String(roles.findIndex((r) => r.id === active) + 1).padStart(2, "0")}
                  </span>{" "}
                  <span className="text-foreground">{roles.find((r) => r.id === active)!.short}</span>
                </>
              }
            />
          </div>
          {roles.map((r, i) => (
            <article
              key={r.id}
              id={`xp-${r.id}`}
              ref={(el) => {
                refs.current[r.id] = el;
              }}
              data-active={active === r.id ? "" : undefined}
              className="xp-role scroll-mt-48 py-12 md:scroll-mt-28 md:py-14"
            >
              <div className="flex items-start justify-between gap-6">
                <div>
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Eyebrow>
                      {String(i + 1).padStart(2, "0")} · {r.period}
                    </Eyebrow>
                  </span>
                  <h3 className="mt-4 text-3xl font-light leading-[1.05] tracking-[-0.02em] text-foreground md:text-5xl">
                    {r.role}
                  </h3>
                  <p className="mt-2 text-[hsl(var(--foreground-soft))]">
                    <CompanyLink role={r} />
                    {r.location && (
                      <>
                        {" "}
                        <span className="text-[hsl(var(--foreground-faint))]">·</span>{" "}
                        <span className="text-[hsl(var(--foreground-muted))]">{r.location}</span>
                      </>
                    )}
                  </p>
                </div>
                {r.metric && <Metric metric={r.metric} />}
              </div>

              <p className="mt-8 max-w-2xl text-lg font-light text-[hsl(var(--foreground-soft))]">
                {r.summary}
              </p>
              {r.stack.length > 0 && (
                <div className="mt-8">
                  <Stack items={r.stack} />
                </div>
              )}
              {r.groups.length > 0 && <RoleDetails role={r} />}
            </article>
          ))}
        </div>
      </div>
    </>
  );
}

export function Experience() {
  return (
    <section id="experience" className="relative py-32">
      {/* Subtle background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[hsl(var(--wash))] to-transparent opacity-50" />

      {/* Static noise with fade */}
      <div
        className="grain-section absolute inset-0 pointer-events-none z-[1]"
        style={{
          maskImage: `linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)`,
          WebkitMaskImage: `linear-gradient(to bottom, transparent 0%, black 15%, black 85%, transparent 100%)`,
          opacity: 0.06,
        }}
      />

      <div className="relative z-[2] container mx-auto px-6 md:px-12">
        <IndexReader />
      </div>
    </section>
  );
}
