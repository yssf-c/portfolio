"use client";

import { useCallback, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { degrees, type Degree } from "@/lib/profile-data";

const msc = degrees.find((degree) => degree.id === "msc")!;
const basc = degrees.find((degree) => degree.id === "basc")!;
const EASE = [0.16, 1, 0.3, 1] as const;

/** A sheet that lies slightly askew, and straightens and leans towards the pointer when it is over it. */
function TiltCard({ className, rest, children }: { className: string; rest: number; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  // The sheet's box, read once per hover (and again only after a scroll or a
  // resize could have moved it), so a pointermove never forces a layout read.
  const rectRef = useRef<DOMRect | null>(null);
  // The latest pointer position over the sheet, as shares of its box, written
  // out at most once a frame.
  const pointRef = useRef({ x: 0.5, y: 0.5 });
  const frameRef = useRef(0);

  const invalidate = useCallback(() => {
    rectRef.current = null;
  }, []);

  const stopWatching = useCallback(() => {
    window.removeEventListener("scroll", invalidate);
    window.removeEventListener("resize", invalidate);
  }, [invalidate]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      stopWatching();
    },
    [stopWatching],
  );

  const paint = () => {
    frameRef.current = 0;
    const card = ref.current;
    if (!card) return;
    const { x, y } = pointRef.current;
    card.style.setProperty("--rx", `${((0.5 - y) * 6).toFixed(2)}deg`);
    card.style.setProperty("--ry", `${((x - 0.5) * 8).toFixed(2)}deg`);
    card.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
    card.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
    card.dataset.lit = "";
  };
  const enter = (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    rectRef.current = null;
    stopWatching();
    window.addEventListener("scroll", invalidate, { passive: true });
    window.addEventListener("resize", invalidate, { passive: true });
  };
  const move = (event: React.PointerEvent) => {
    const card = ref.current;
    if (reduceMotion || !card || event.pointerType !== "mouse") return;
    const rect = rectRef.current ?? (rectRef.current = card.getBoundingClientRect());
    pointRef.current.x = (event.clientX - rect.left) / rect.width;
    pointRef.current.y = (event.clientY - rect.top) / rect.height;
    if (!frameRef.current) frameRef.current = requestAnimationFrame(paint);
  };
  const leave = () => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    rectRef.current = null;
    stopWatching();
    const card = ref.current;
    if (!card) return;
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
    delete card.dataset.lit;
  };
  return (
    <article
      ref={ref}
      className={className}
      style={{ "--rest": `${rest}deg` } as CSSProperties}
      onPointerEnter={enter}
      onPointerMove={move}
      onPointerLeave={leave}
    >
      {children}
      <span className="diploma-sheen" aria-hidden="true" />
    </article>
  );
}

type Sheet = {
  id: Degree["id"];
  rest: number;
  /** The lines above the name, between the name and the degree, and after it. */
  conferral: string;
  having: ReactNode;
  degree: string;
  field?: string;
  rights: ReactNode;
  given: ReactNode;
  /** Only a conferred degree carries the university's seal; one still expected does not. */
  sealed: boolean;
  /** What the sheet itself does not say, set under it. */
  notes: { label: string; value: ReactNode }[];
};

/** The four offices that sign a diploma, in the corners they sign in. */
const OFFICES = ["Chancellor", "Dean", "President and Vice-Chancellor", "Secretary-General"];

/**
 * A degree set out as the University of Ottawa's parchment: its two names in
 * garnet either side of its arms, the Senate's sentence down the middle, the
 * seal at the foot and an office in each corner.
 */
function Diploma({ sheet }: { sheet: Sheet }) {
  return (
    // The site guide's citations point at a degree by this id.
    <figure id={`education-${sheet.id}`} className="diploma-figure scroll-mt-28">
      <TiltCard className="diploma" rest={sheet.rest}>
        <div className="diploma-sheet">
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
          <p className="diploma-line diploma-conferral">{sheet.conferral}</p>
          <p className="diploma-name">Youssef Chouay</p>
          <p className="diploma-line diploma-having">{sheet.having}</p>
          <h3 className="diploma-degree">{sheet.degree}</h3>
          {sheet.field && <p className="diploma-field">{sheet.field}</p>}
          <p className="diploma-line diploma-rights">{sheet.rights}</p>
          <p className="diploma-line diploma-given">{sheet.given}</p>
          <footer className="diploma-foot">
            {/* The university's seal, lifted from a photograph of the parchment like the arms. */}
            {sheet.sealed && (
              <Image
                className="diploma-seal"
                src="/education/uottawa-seal.webp"
                alt=""
                width={536}
                height={536}
                unoptimized
              />
            )}
            {OFFICES.map((office) => (
              <small key={office} className="diploma-office">
                {office}
              </small>
            ))}
          </footer>
        </div>
      </TiltCard>
      <figcaption className="diploma-notes">
        <dl>
          {sheet.notes.map((note) => (
            <div key={note.label}>
              <dt>{note.label}</dt>
              <dd>{note.value}</dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  );
}

/**
 * The two degrees as University of Ottawa diplomas on a desk. The bachelor's is
 * conferred; the master's is still expected, so its sheet says so and goes unsealed.
 */
export function Diplomas() {
  const conferral = "The Senate of the University of Ottawa has conferred on";
  const having = (
    <>
      who has fulfilled all the requirements and <br />
      passed the prescribed examinations, the degree of
    </>
  );
  const rights = (
    <>
      with all the rights, honours and privileges proper to it. <br />
      In testimony whereof we have hereto subscribed our names and caused <br />
      the seal of the University to be affixed to this document.
    </>
  );
  const sheets: Sheet[] = [
    {
      id: "msc",
      rest: -1.2,
      conferral: "The Senate of the University of Ottawa is to confer on",
      having: (
        <>
          on fulfilling all the requirements and <br />
          passing the prescribed examinations, the degree of
        </>
      ),
      degree: `${msc.title[0]} ${msc.title[1]}`,
      rights: (
        <>
          with all the rights, honours and privileges proper to it. <br />
          This sheet is a preview: the degree is still in progress <br />
          and has not yet been conferred, signed or sealed.
        </>
      ),
      given: "Expected at Ottawa, in December 2026.",
      sealed: false,
      notes: [
        { label: "Status", value: msc.status },
        { label: "Thesis", value: msc.thesis },
        { label: "Supervisor", value: msc.supervisor },
        { label: "Scholarships", value: msc.funding?.amount },
        { label: "Period", value: msc.period },
      ],
    },
    {
      id: "basc",
      rest: 1.6,
      conferral,
      having,
      degree: `${basc.title[0]} ${basc.title[1]}`,
      field: basc.field,
      rights,
      given: "Given at Ottawa, in December 2024.",
      sealed: true,
      notes: [
        { label: "Status", value: basc.status },
        { label: "Period", value: basc.period },
        { label: "Grade point average", value: basc.gpa },
        { label: "Coursework", value: basc.coursework?.map((course) => course.name).join(" · ") },
      ],
    },
  ];
  return (
    <motion.div
      className="diplomas"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.9, ease: EASE }}
    >
      {sheets.map((sheet) => (
        <Diploma key={sheet.id} sheet={sheet} />
      ))}
    </motion.div>
  );
}
