"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import Image from "next/image";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useSpring,
  type MotionValue,
  type PanInfo,
  type Transition,
} from "framer-motion";
import { degrees, type Degree } from "@/lib/profile-data";
import { CITATION_REVEAL_EVENT } from "@/components/citation-focus";
import { grown } from "@/components/diploma-mesh";
import {
  ASSEMBLE,
  BACK,
  FRONT,
  H,
  MESH,
  ORIGIN,
  PERIMETER,
  SWAP,
  VERTICES,
  W,
  play,
  poseTransform,
  type BuildKind,
  type Pose,
} from "@/components/diploma-build";

const msc = degrees.find((degree) => degree.id === "msc")!;
const basc = degrees.find((degree) => degree.id === "basc")!;
/** Newest first: the master's starts on top of the pile. */
const SHEETS: Degree[] = [msc, basc];
const YEAR: Record<Degree["id"], string> = { msc: "2026", basc: "2024" };
const EASE = [0.16, 1, 0.3, 1] as const;

/* The desk is laid out at a fixed size and scaled to its column, so a phone
   sees the same arrangement as a monitor, only smaller. */
const DESK = { w: 980, h: 800, x: 16, y: 96 };
const BOX: CSSProperties = { left: DESK.x, top: DESK.y, width: W, height: H };
const TURN = `${ORIGIN[0]}px ${ORIGIN[1]}px`;
/** Before the desk is first seen the sheet beneath waits, hidden, under the one on top. */
const TUCKED: Pose = { ...FRONT, y: 40, scale: 0.97 };

/* ---------------------------------------------------------------------------
   The parchment
   ------------------------------------------------------------------------- */

/** The four offices that sign a diploma, in the corners they sign in. */
const OFFICES = ["Chancellor", "Dean", "President and Vice-Chancellor", "Secretary-General"];

const WORDING: Record<Degree["id"], { degree: string; field?: string; given: string }> = {
  msc: { degree: "Master of Computer Science", given: "Given on December 15, 2026." },
  basc: { degree: "Bachelor of Applied Science", field: basc.field, given: "Given in December 2024." },
};

type Seal = "on" | "off" | "stamp";

/**
 * A degree set out as the University of Ottawa's parchment: its two names in
 * garnet either side of its arms, the Senate's sentence down the middle, the
 * seal at the foot and an office in each corner.
 */
function DiplomaSheet({ sheet, seal }: { sheet: Degree; seal: Seal }) {
  const wording = WORDING[sheet.id];
  return (
    <div className="diploma-sheet" data-seal={seal}>
      <header className="diploma-head">
        <Image
          className="diploma-wordmark"
          lang="fr"
          src="/education/uottawa-name-fr.svg"
          alt="Université d’Ottawa"
          width={194}
          height={74}
          unoptimized
        />
        <Image className="diploma-arms" src="/education/uottawa-arms.webp" alt="" width={488} height={456} unoptimized />
        <Image
          className="diploma-wordmark"
          src="/education/uottawa-name-en.svg"
          alt="University of Ottawa"
          width={207}
          height={78}
          unoptimized
        />
      </header>
      <p className="diploma-line diploma-conferral">The Senate of the University of Ottawa has conferred on</p>
      <p className="diploma-name">Youssef Chouay</p>
      <p className="diploma-line diploma-having">
        who has fulfilled all the requirements and <br />
        passed the prescribed examinations, the degree of
      </p>
      <h3 className="diploma-degree">{wording.degree}</h3>
      {wording.field && <p className="diploma-field">{wording.field}</p>}
      <p className="diploma-line diploma-rights">
        with all the rights, honours and privileges proper to it. <br />
        In testimony whereof we have hereto subscribed our names and caused <br />
        the seal of the University to be affixed to this document.
      </p>
      <p className="diploma-line diploma-given">{wording.given}</p>
      <footer className="diploma-foot">
        {/* The university's seal, lifted from a photograph of the parchment like the arms. */}
        <span className="diploma-seal">
          <Image src="/education/uottawa-seal.webp" alt="" width={536} height={536} unoptimized />
          <span className="diploma-seal-ring" aria-hidden="true" />
        </span>
        {OFFICES.map((office) => (
          <small key={office} className="diploma-office">
            {office}
          </small>
        ))}
      </footer>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   The desk
   ------------------------------------------------------------------------- */

type Build = { key: number; kind: BuildKind; from: number; to: number };
type SealMode = "off" | "stamp" | "on";
type PoseValues = Record<keyof Pose | "opacity", MotionValue<number>>;

/**
 * The reader's reduced-motion setting. Read through the store API so the page
 * hydrates as the server drew it (nothing reduced) and then updates.
 */
const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribeToReduce(onChange: () => void) {
  const query = window.matchMedia(REDUCE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
function useReduce() {
  return useSyncExternalStore(subscribeToReduce, () => window.matchMedia(REDUCE).matches, () => false);
}

/** Scale the fixed-size desk to its column. */
function useDeskScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth / DESK.w);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, scale] as const;
}

/** The sheet on top leans toward the pointer and catches the light where it is. */
function useLean(enabled: boolean) {
  const rx = useSpring(0, { stiffness: 140, damping: 18 });
  const ry = useSpring(0, { stiffness: 140, damping: 18 });
  const lightRef = useRef<HTMLSpanElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const reset = useCallback(() => {
    rectRef.current = null;
    rx.set(0);
    ry.set(0);
    lightRef.current?.removeAttribute("data-on");
  }, [rx, ry]);
  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!enabled || event.pointerType !== "mouse") return;
    const rect = rectRef.current ?? (rectRef.current = event.currentTarget.getBoundingClientRect());
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    rx.set((0.5 - py) * 5);
    ry.set((px - 0.5) * 7);
    lightRef.current?.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    lightRef.current?.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
    lightRef.current?.setAttribute("data-on", "");
  };
  return { rx, ry, lightRef, reset, onPointerMove, onPointerLeave: reset, onPointerEnter: () => (rectRef.current = null) };
}

function usePose(initial: Pose, opacity: number): PoseValues {
  return {
    x: useMotionValue(initial.x),
    y: useMotionValue(initial.y),
    rotate: useMotionValue(initial.rotate),
    scale: useMotionValue(initial.scale),
    opacity: useMotionValue(opacity),
  };
}

const jumpTo = (values: PoseValues, pose: Pose, opacity = 1) => {
  values.x.jump(pose.x);
  values.y.jump(pose.y);
  values.rotate.jump(pose.rotate);
  values.scale.jump(pose.scale);
  values.opacity.jump(opacity);
};
const glideTo = (values: PoseValues, pose: Partial<Pose>, options: Transition) =>
  (Object.keys(pose) as (keyof Pose)[]).forEach((key) => animate(values[key], pose[key]!, options));
const readPose = (values: PoseValues): Pose => ({
  x: values.x.get(),
  y: values.y.get(),
  rotate: values.rotate.get(),
  scale: values.scale.get(),
});

/** Run `fn` once the browser has drawn `frames` more frames. */
function afterFrames(frames: number, fn: () => void) {
  const step = () => (frames-- <= 0 ? fn() : requestAnimationFrame(step));
  requestAnimationFrame(step);
}

/** The incoming sheet, cut along the mesh: one piece per triangle. */
function Pieces({ sheet, kind, refs }: { sheet: Degree; kind: BuildKind; refs: React.RefObject<BuildRefs> }) {
  const swap = kind === "swap";
  return (
    <div className="desk-pieces" style={BOX} aria-hidden="true">
      {MESH.map((tri, i) => {
        const { box, centroid } = tri;
        const clip = `polygon(${grown(tri, 2.2)
          .map(([x, y]) => `${(x - box.x).toFixed(2)}px ${(y - box.y).toFixed(2)}px`)
          .join(",")})`;
        return (
          <div
            key={i}
            ref={(el) => void (refs.current.pieces[i] = el)}
            className="desk-piece"
            style={{
              left: box.x,
              top: box.y,
              width: box.w,
              height: box.h,
              // Every piece turns about the sheet's own point, so together they move as one sheet would.
              transformOrigin: `${ORIGIN[0] - box.x}px ${ORIGIN[1] - box.y}px`,
              transform: poseTransform(swap ? BACK : FRONT),
              visibility: "hidden",
            }}
          >
            <div
              ref={(el) => void (refs.current.cuts[i] = el)}
              className="desk-piece-cut"
              style={{ clipPath: clip, transformOrigin: `${centroid[0] - box.x}px ${centroid[1] - box.y}px`, ["--seal" as string]: swap ? 1 : 0 }}
            >
              <div className="diploma desk-piece-paper" style={{ left: -box.x, top: -box.y }}>
                <DiplomaSheet sheet={sheet} seal="on" />
                <span ref={(el) => void (refs.current.dims[i] = el)} className="desk-piece-dim" style={{ opacity: swap ? 1 : 0 }} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The gold lattice the pieces are laid into, at the front of the desk. */
function Scaffold({ refs }: { refs: React.RefObject<BuildRefs> }) {
  return (
    <svg
      className="desk-scaffold"
      viewBox={`0 0 ${W} ${H}`}
      style={{ ...BOX, transform: poseTransform(FRONT), transformOrigin: TURN }}
      aria-hidden="true"
    >
      {MESH.map((tri, i) => (
        <polygon
          key={i}
          ref={(el) => void (refs.current.seams[i] = el)}
          points={tri.points.map((p) => p.join(",")).join(" ")}
          style={{ strokeDasharray: PERIMETER[i], strokeDashoffset: PERIMETER[i], opacity: 0 }}
        />
      ))}
      {VERTICES.map(({ point: [x, y] }, i) => (
        <circle key={i} ref={(el) => void (refs.current.vertices[i] = el)} cx={x} cy={y} r={2.4} style={{ opacity: 0 }} />
      ))}
    </svg>
  );
}

type BuildRefs = {
  pieces: (HTMLDivElement | null)[];
  cuts: (HTMLDivElement | null)[];
  dims: (HTMLSpanElement | null)[];
  seams: (SVGPolygonElement | null)[];
  vertices: (SVGCircleElement | null)[];
};

export function Diplomas() {
  const reduce = useReduce();
  const [deskRef, scale] = useDeskScale();
  const inView = useInView(deskRef, { once: true, amount: 0.35 });
  /** The sheet lying on top. */
  const [front, setFront] = useState(0);
  /** The degree the reading column describes: the one asked for, even while its sheet is still on its way. */
  const [active, setActive] = useState(0);
  const [entered, setEntered] = useState(false);
  const [seal, setSeal] = useState<SealMode>("off");
  const [build, setBuild] = useState<Build | null>(null);

  const frontRef = useRef(0);
  const enteredRef = useRef(false);
  const busyRef = useRef(false);
  const pendingRef = useRef<number | null>(null);
  const keyRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => void (mountedRef.current = false);
  }, []);

  const poses = [usePose(FRONT, 1), usePose(TUCKED, 0)];
  const pans = [useMotionValue(0), useMotionValue(0)];
  const papers = useRef<(HTMLDivElement | null)[]>([]);
  const shadows = useRef<(HTMLSpanElement | null)[]>([]);
  const ghostRef = useRef<HTMLDivElement>(null);
  const shadowLayerRef = useRef<HTMLDivElement>(null);
  const buildRefs = useRef<BuildRefs>({ pieces: [], cuts: [], dims: [], seams: [], vertices: [] });

  const still = (entered || reduce) && !build;
  const lean = useLean(still && !reduce);

  /** Lay both sheets where they belong, at once. */
  const placeAt = useCallback(
    (top: number, shown: boolean) => {
      jumpTo(poses[top], FRONT, 1);
      jumpTo(poses[1 - top], shown ? BACK : TUCKED, shown ? 1 : 0);
      // An instant reorder can follow a swipe: drop any drag offset with it.
      pans[0].jump(0);
      pans[1].jump(0);
    },
    // The motion values never change identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const bring = useCallback(
    (index: number) => {
      setActive(index);
      if (reduce || !enteredRef.current) {
        // Nothing to animate: with reduced motion, or before the desk has been seen, the pile simply reorders.
        if (index === frontRef.current || busyRef.current) {
          pendingRef.current = busyRef.current ? index : null;
          return;
        }
        frontRef.current = index;
        setFront(index);
        placeAt(index, reduce);
        return;
      }
      if (busyRef.current) {
        pendingRef.current = index;
        return;
      }
      if (index === frontRef.current) return;
      busyRef.current = true;
      setBuild({ key: ++keyRef.current, kind: "swap", from: frontRef.current, to: index });
    },
    [placeAt, reduce],
  );
  const bringRef = useRef(bring);
  useEffect(() => {
    bringRef.current = bring;
  }, [bring]);

  // With reduced motion nothing is built: both sheets are simply there, sealed.
  useLayoutEffect(() => {
    if (reduce) placeAt(frontRef.current, true);
  }, [placeAt, reduce]);

  const enter = useCallback(() => {
    busyRef.current = true;
    setBuild({ key: ++keyRef.current, kind: "assemble", from: frontRef.current, to: frontRef.current });
  }, []);

  // The first time the desk comes into view, the sheet on top is put together in front of the reader.
  useEffect(() => {
    if (inView && !reduce && !enteredRef.current && !busyRef.current) enter();
  }, [enter, inView, reduce]);

  // Play a build, then hand the desk back to the real sheets without a seam.
  useLayoutEffect(() => {
    if (!build) return;
    const { from, to, kind } = build;
    const refs = buildRefs.current;

    if (kind === "swap") {
      lean.reset();
      animate(pans[from], 0, { type: "spring", stiffness: 240, damping: 28 });
      // A sheet lifted by a hover settles back before its pieces leave it.
      glideTo(poses[to], BACK, { duration: 0.32, ease: EASE });
    } else {
      const under = poses[1 - to];
      glideTo(under, BACK, { duration: 1.15, ease: [0.45, 0, 0.15, 1], delay: 1.05 });
      animate(under.opacity, 1, { duration: 0.55, delay: 1.05 });
    }

    const land = () => {
      if (!mountedRef.current) return;
      const settle = () => {
        if (!mountedRef.current) return;
        papers.current.forEach((paper) => paper?.style.removeProperty("clip-path"));
        enteredRef.current = true;
        busyRef.current = false;
        setEntered(true);
        setBuild(null);
        setSeal("stamp");
        const next = pendingRef.current;
        pendingRef.current = null;
        if (next !== null && next !== frontRef.current) bringRef.current(next);
      };
      if (kind === "assemble") return settle();
      // Both real sheets are invisible here (fully cut away); move them to their new places
      // under the pieces and the re-formed sheet, then let those go once they have been drawn.
      shadows.current[from]?.style.removeProperty("opacity");
      jumpTo(poses[to], FRONT);
      jumpTo(poses[from], BACK);
      frontRef.current = to;
      flushSync(() => {
        setFront(to);
        setSeal("off");
      });
      afterFrames(3, settle);
    };

    return play(
      kind === "swap" ? SWAP : ASSEMBLE,
      {
        ...refs,
        shadow: shadowLayerRef.current,
        outgoing: kind === "swap" ? papers.current[from] : null,
        outgoingShadow: kind === "swap" ? shadows.current[from] : null,
        incoming: kind === "swap" ? papers.current[to] : null,
        ghost: ghostRef.current,
        livePose: () => readPose(poses[to]),
      },
      land,
    );
    // Runs once per build; the refs and motion values are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build]);

  // A citation in the chat brings the cited degree to the top of the pile.
  useEffect(() => {
    const onReveal = (event: Event) => {
      const id = (event as CustomEvent<{ id: string }>).detail?.id;
      const index = SHEETS.findIndex((sheet) => `education-${sheet.id}` === id);
      if (index >= 0) bringRef.current(index);
    };
    window.addEventListener(CITATION_REVEAL_EVENT, onReveal);
    return () => window.removeEventListener(CITATION_REVEAL_EVENT, onReveal);
  }, []);

  const onPan = (index: number) => (_: unknown, info: PanInfo) => {
    if (!still || index !== front || !scale) return;
    pans[index].set((info.offset.x / scale) * 0.45);
  };
  const onPanEnd = (index: number) => (_: unknown, info: PanInfo) => {
    if (index !== front) return;
    if (still && (Math.abs(info.offset.x) > 56 || Math.abs(info.velocity.x) > 450)) bring(1 - front);
    else animate(pans[index], 0, { type: "spring", stiffness: 260, damping: 26 });
  };
  const reach = (index: number, toward: boolean) => {
    if (index === front || !still || reduce) return;
    glideTo(poses[index], toward ? { y: BACK.y - 18, rotate: BACK.rotate + 0.9 } : { y: BACK.y, rotate: BACK.rotate }, {
      duration: 0.5,
      ease: EASE,
    });
  };

  return (
    <div className="desk" data-busy={build ? "" : undefined}>
      <div className="desk-stage">
        <div ref={deskRef} className="desk-frame" style={{ aspectRatio: `${DESK.w} / ${DESK.h}` }}>
          <div
            className="desk-plane"
            style={{ width: DESK.w, height: DESK.h, transform: `scale(${scale})`, visibility: scale ? "visible" : "hidden" }}
          >
            {SHEETS.map((sheet, index) => {
              const isFront = index === front;
              const pose = poses[index];
              return (
                <motion.figure
                  key={sheet.id}
                  // The site guide's citations point at a degree by this id.
                  id={`education-${sheet.id}`}
                  className="desk-sheet scroll-mt-28"
                  data-role={isFront ? "front" : "back"}
                  data-waiting={isFront && !entered && !reduce ? "" : undefined}
                  aria-label={`${sheet.title.join(" ")}, ${sheet.conferred}`}
                  style={{
                    ...BOX,
                    zIndex: isFront ? 3 : 1,
                    transformOrigin: TURN,
                    x: pose.x,
                    y: pose.y,
                    rotate: pose.rotate,
                    scale: pose.scale,
                    opacity: pose.opacity,
                  }}
                  onClick={isFront ? undefined : () => bring(index)}
                  onPointerEnter={() => reach(index, true)}
                  onPointerLeave={() => reach(index, false)}
                >
                  <motion.div
                    className="desk-lean"
                    style={isFront ? { rotateX: lean.rx, rotateY: lean.ry, x: pans[index] } : { x: pans[index] }}
                    onPointerEnter={isFront ? lean.onPointerEnter : undefined}
                    onPointerMove={isFront ? lean.onPointerMove : undefined}
                    onPointerLeave={isFront ? lean.onPointerLeave : undefined}
                    onPan={onPan(index)}
                    onPanEnd={onPanEnd(index)}
                  >
                    <span ref={(el) => void (shadows.current[index] = el)} className="desk-shadow" aria-hidden="true" />
                    <div ref={(el) => void (papers.current[index] = el)} className="diploma">
                      <DiplomaSheet sheet={sheet} seal={reduce ? "on" : isFront ? seal : "on"} />
                      <span ref={isFront ? lean.lightRef : undefined} className="desk-light" aria-hidden="true" />
                      <span className="desk-dim" aria-hidden="true" />
                    </div>
                  </motion.div>
                  <button
                    type="button"
                    className="desk-tab"
                    tabIndex={isFront ? -1 : 0}
                    aria-hidden={isFront}
                    onClick={(event) => {
                      event.stopPropagation();
                      bring(index);
                    }}
                  >
                    {sheet.short} {YEAR[sheet.id]}
                  </button>
                </motion.figure>
              );
            })}

            {build && (
              <div key={build.key} className="desk-build">
                {build.kind === "swap" && (
                  <div
                    ref={ghostRef}
                    className="desk-ghost"
                    style={{ ...BOX, transform: poseTransform(BACK), transformOrigin: TURN, clipPath: "inset(50%)" }}
                    aria-hidden="true"
                  >
                    <div className="diploma">
                      <DiplomaSheet sheet={SHEETS[build.from]} seal="on" />
                      <span className="desk-dim" />
                    </div>
                  </div>
                )}
                <div
                  ref={shadowLayerRef}
                  className="desk-shadow desk-shadow-layer"
                  style={{ ...BOX, transform: poseTransform(FRONT), transformOrigin: TURN, opacity: 0 }}
                  aria-hidden="true"
                />
                <Pieces sheet={SHEETS[build.to]} kind={build.kind} refs={buildRefs} />
                <Scaffold refs={buildRefs} />
              </div>
            )}
          </div>
        </div>
        <p className="desk-hint" aria-hidden="true">
          <span className="desk-hint-fine">Select the sheet beneath to bring it forward</span>
          <span className="desk-hint-touch">Swipe the sheet to bring the other forward</span>
        </p>
      </div>

      <DeskPanel active={SHEETS[active]} onPick={(index) => bring(index)} front={active} />
    </div>
  );
}

/* ---------------------------------------------------------------------------
   The reading column
   ------------------------------------------------------------------------- */

const rise = {
  hidden: { opacity: 0, y: 16 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
  gone: { opacity: 0, y: -8, transition: { duration: 0.25, ease: "easeIn" } },
} as const;

function Line({ children }: { children: ReactNode }) {
  return (
    <span className="desk-title-line">
      <motion.span
        variants={{
          hidden: { y: "105%" },
          shown: { y: "0%", transition: { duration: 0.85, ease: EASE } },
          gone: { y: "-105%", transition: { duration: 0.3, ease: "easeIn" } },
        }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function courseworkByArea(sheet: Degree) {
  const groups = new Map<string, string[]>();
  for (const course of sheet.coursework ?? []) groups.set(course.area, [...(groups.get(course.area) ?? []), course.name]);
  return [...groups];
}

function DeskPanel({ active, front, onPick }: { active: Degree; front: number; onPick: (index: number) => void }) {
  const tabsRef = useRef<HTMLDivElement>(null);
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = (front + (event.key === "ArrowRight" ? 1 : SHEETS.length - 1)) % SHEETS.length;
    onPick(next);
    (tabsRef.current?.children[next] as HTMLElement | undefined)?.focus();
  };

  const facts = [
    { label: "Conferred", value: active.conferred },
    active.supervisor && { label: "Supervisor", value: active.supervisor },
    active.funding && { label: "Scholarships", value: active.funding.amount },
    active.gpa && { label: "Grade point average", value: active.gpa },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div className="desk-panel">
      <div ref={tabsRef} className="desk-tabs" role="tablist" aria-label="Degree" onKeyDown={onKeyDown}>
        {SHEETS.map((sheet, index) => (
          <button
            key={sheet.id}
            type="button"
            role="tab"
            id={`degree-tab-${sheet.id}`}
            aria-selected={index === front}
            aria-controls="degree-panel"
            tabIndex={index === front ? 0 : -1}
            className="desk-tab-button"
            onClick={() => onPick(index)}
          >
            <span>{sheet.short}</span>
            <span className="desk-tab-year">{YEAR[sheet.id]}</span>
            {index === front && (
              <motion.span layoutId="desk-tab-line" className="desk-tab-line" transition={{ duration: 0.6, ease: EASE }} />
            )}
          </button>
        ))}
      </div>

      <div className="desk-body-frame">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.id}
            id="degree-panel"
            role="tabpanel"
            aria-labelledby={`degree-tab-${active.id}`}
            className="desk-body"
            initial="hidden"
            animate="shown"
            exit="gone"
            transition={{ staggerChildren: 0.07 }}
          >
            <h3 className="desk-title">
              <Line>{active.title[0]}</Line>
              <Line>
                <em>{active.title[1]}</em>
              </Line>
            </h3>
            <motion.p variants={rise} className="desk-meta">
              {active.id === "msc" ? "Graph theory" : active.field} <span aria-hidden="true">·</span> University of Ottawa{" "}
              <span aria-hidden="true">·</span> {active.period}
            </motion.p>

            {active.thesis && (
              <motion.figure variants={rise} className="desk-thesis">
                <figcaption>Thesis</figcaption>
                <blockquote>{active.thesis}</blockquote>
              </motion.figure>
            )}

            {active.coursework && (
              <motion.div variants={rise} className="desk-courses">
                {courseworkByArea(active).map(([area, names]) => (
                  <div key={area}>
                    <span>{area}</span>
                    {names.map((name) => (
                      <p key={name}>{name}</p>
                    ))}
                  </div>
                ))}
              </motion.div>
            )}

            <motion.dl variants={rise} className="desk-facts">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </motion.dl>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
