import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import type { ProjectSignature } from "@/components/project-signature-transition";
import { NextProject } from "@/components/projects/case-study-controls";

export { CopyCommand, ReducedMotion, TabList } from "@/components/projects/case-study-controls";

/*
 * The shared, quiet skeleton every project page is built from: a hero, a few
 * short sections, a facts list, and a link to the next project. Each page
 * brings its own palette and typeface through its theme class. The
 * interactive pieces live in case-study-controls, so the rest stays on the
 * server.
 */

type PageId = ProjectSignature["id"];

export function ProjectPage({ id, theme, children }: { id: PageId; theme: string; children: ReactNode }) {
  return (
    <main className={`${theme} pp min-h-screen overflow-clip bg-background text-foreground`} data-project={id}>
      <Navbar />
      {children}
      <NextProject current={id} />
      <Footer />
    </main>
  );
}

const rise = (i: number) => ({ "--i": i }) as CSSProperties;

export function Hero({ mark, name, title, lede, actions, meta, visual, layout = "split" }: {
  mark?: ReactNode; name: string; title: ReactNode; lede: ReactNode; actions: ReactNode;
  meta?: ReactNode; visual: ReactNode; layout?: "split" | "stacked";
}) {
  return (
    <section id="project-top" className={`pp-hero pp-hero-${layout}`}>
      <div className="pp-width">
        <Link href="/#work" className="pp-back pp-rise" style={rise(0)}><ArrowLeft size={14} />All work</Link>
        <div className="pp-hero-grid">
          <div className="pp-hero-copy">
            <p className="pp-name pp-rise" style={rise(1)}>{mark}<span>{name}</span></p>
            <h1 className="pp-title pp-rise" style={rise(2)}>{title}</h1>
            <p className="pp-lede pp-rise" style={rise(3)}>{lede}</p>
            <div className="pp-actions pp-rise" style={rise(4)}>{actions}</div>
            {meta && <p className="pp-meta pp-rise" style={rise(5)}>{meta}</p>}
          </div>
          <div className="pp-hero-visual pp-rise" style={rise(layout === "split" ? 3 : 5)}>{visual}</div>
        </div>
      </div>
    </section>
  );
}

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="pp-width">
      <dl className="pp-facts">{items.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
    </div>
  );
}

/** A heading beside its prose; `wide` content spans the full measure below. */
export function Section({ id, title, children, wide }: { id: string; title: ReactNode; children?: ReactNode; wide?: ReactNode }) {
  return (
    <section id={id} className="pp-section">
      <div className="pp-width pp-section-grid pp-reveal">
        <h2 className="pp-h2">{title}</h2>
        {children && <div className="pp-prose">{children}</div>}
      </div>
      {wide && <div className="pp-width pp-wide pp-reveal">{wide}</div>}
    </section>
  );
}

/** Term and description rows, for the handful of details a project needs. */
export function Rows({ items }: { items: [ReactNode, ReactNode][] }) {
  return <dl className="pp-rows">{items.map(([term, text], i) => <div key={i}><dt>{term}</dt><dd>{text}</dd></div>)}</dl>;
}
