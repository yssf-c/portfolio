"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy } from "lucide-react";
import { MotionConfig } from "framer-motion";
import { PROJECT_SIGNATURES, startProjectSignatureTransition, type ProjectSignature } from "@/components/project-signature-transition";

type PageId = ProjectSignature["id"];
// A parked page (Phishing Detection) sits outside the cycle and leads back into it.
const ORDER: PageId[] = ["ramelli", "querno", "gallery-glow", "mugshot", "biketrack", "ternpost", "glui"];

/** Lets server-rendered pages honour the visitor's reduced-motion setting. */
export function ReducedMotion({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/** Roving-focus tabs, shared by the pages that switch between screens. */
export function TabList({ label, prefix, items, selected, onSelect }: {
  label: string; prefix: string; items: { id: string; label: string }[]; selected: number; onSelect: (index: number) => void;
}) {
  return (
    <div className="pp-tabs" role="tablist" aria-label={label}>
      {items.map((item, index) => <button key={item.id} id={`${prefix}-tab-${item.id}`} type="button" role="tab" aria-selected={selected === index} aria-controls={`${prefix}-panel`} tabIndex={selected === index ? 0 : -1} onClick={() => onSelect(index)} onKeyDown={event => {
        const last = items.length - 1;
        const next = event.key === "ArrowRight" ? (index + 1) % items.length : event.key === "ArrowLeft" ? (index + last) % items.length : event.key === "Home" ? 0 : event.key === "End" ? last : null;
        if (next === null) return;
        event.preventDefault(); onSelect(next); document.getElementById(`${prefix}-tab-${items[next].id}`)?.focus();
      }}>{item.label}</button>)}
    </div>
  );
}

/** The next project, previewed in the color its transition opens on. */
export function NextProject({ current }: { current: PageId }) {
  const next = PROJECT_SIGNATURES[ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]];
  const style = { "--next-bg": next.bg, "--next-fg": next.fg, "--next-font": next.font } as CSSProperties;
  return (
    <section className="pp-next" data-guide-skip data-next={next.id} style={style}>
      <Link href={`/projects/${next.id}`} onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); startProjectSignatureTransition(next.id);
      }}>
        <span className="pp-next-label">Next project</span>
        <span className="pp-next-name">{next.title}</span>
        <span className="pp-next-line">{next.line}<ArrowRight size={16} /></span>
      </Link>
    </section>
  );
}

export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return <div className="study-command"><code><span>$ </span>{command}</code><button type="button" aria-label={copied ? "Command copied" : "Copy install command"} onClick={async () => {
    try { await navigator.clipboard.writeText(command); setCopied(true); setFailed(false); }
    catch { setFailed(true); }
  }}>{copied ? <Check size={17} /> : <Copy size={17} />}</button><span className={failed ? "study-command-error" : "sr-only"} role="status">{failed ? "Select the command to copy it." : copied ? "Command copied" : ""}</span></div>;
}
