"use client";

import { SecretRoom } from "./secret-room";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ArrowUp, Check, Link as LinkIcon } from "lucide-react";

const CONSOLE_NOTES = {
  chess: [
    "♞ Reading the source? Respect.",
    "The chess terminal understands more than it admits. Try `help` under v3, then `yolo`, then `knight`. Don’t try `echo`.",
  ],
  markets: [
    "∿ Reading the source? Respect.",
    "Shock the market three times, then read the line under the headline.",
  ],
  other: ["Reading the source? Respect."],
};

/** The bar starts empty and is scaled from its left edge, so filling it never re-lays out the page. */
const PROGRESS_BAR_STYLE: CSSProperties = {
  width: "100%",
  transform: "scaleX(0)",
  transformOrigin: "left center",
};

export function NoteReader({
  chapters,
  kind = "other",
}: {
  chapters: { id: string; title: string }[];
  kind?: "markets" | "chess" | "other";
}) {
  // Whole percent only: the label and aria-valuenow change at most a hundred times over a note.
  const [progress, setProgress] = useState(0);
  const progressBarRef = useRef<HTMLSpanElement>(null);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const [title, body] = CONSOLE_NOTES[kind];
    console.log(
      `%c${title}%c\n${body ?? ""}\nPress ? on the page for keyboard shortcuts.`,
      "font: 600 14px Georgia, serif",
      "font: 12px ui-monospace, monospace; line-height: 1.6",
    );
  }, [kind]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target.closest("input, textarea, select, [contenteditable='true']")
      )
        return;
      if (event.key === "?") {
        setHelp((open) => !open);
        return;
      }
      if (event.key === "Escape") setHelp(false);
      if (event.key !== "j" && event.key !== "k") return;
      const tops = chapters
        .map((c) => document.getElementById(c.id))
        .filter((el): el is HTMLElement => Boolean(el))
        .map((el) => el.getBoundingClientRect().top);
      // 120px clears the sticky navbar; a small slack avoids re-selecting the current chapter.
      const index =
        event.key === "j"
          ? tops.findIndex((top) => top > 130)
          : tops.findLastIndex((top) => top < 110);
      const id = index >= 0 ? chapters[index].id : event.key === "k" ? "note-top" : null;
      if (id) document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chapters]);
  const [active, setActive] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const activeRef = useRef("");
  const percentRef = useRef(0);
  useEffect(() => {
    // Where the article and its chapters sit on the page, measured only when
    // the layout changes; scrolling then only does arithmetic.
    let start = 0;
    let available = 1;
    let chapterTops: { id: string; top: number }[] = [];
    let hasArticle = false;
    let lastRatio = Number.NaN;
    let frame = 0;

    const measure = () => {
      const article = document.getElementById("note-body");
      hasArticle = Boolean(article);
      if (!article) return;
      const scrollY = window.scrollY;
      start = article.getBoundingClientRect().top + scrollY;
      available = Math.max(1, article.offsetHeight - window.innerHeight + 140);
      chapterTops = [];
      for (const chapter of chapters) {
        const element = document.getElementById(chapter.id);
        if (element) chapterTops.push({ id: chapter.id, top: element.getBoundingClientRect().top + scrollY });
      }
    };
    const update = () => {
      frame = 0;
      if (!hasArticle) return;
      const scrollY = window.scrollY;
      const pct = Math.max(0, Math.min(100, ((scrollY - start + 140) / available) * 100));
      const ratio = pct / 100;
      if (ratio !== lastRatio) {
        lastRatio = ratio;
        const bar = progressBarRef.current;
        if (bar) bar.style.transform = `scaleX(${ratio})`;
      }
      const rounded = Math.round(pct);
      if (rounded !== percentRef.current) {
        percentRef.current = rounded;
        setProgress(rounded);
      }
      const line = scrollY + 180;
      let current = "";
      for (const chapter of chapterTops) {
        if (chapter.top <= line) current = chapter.id;
      }
      if (current !== activeRef.current) {
        activeRef.current = current;
        setActive(current);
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
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure, { passive: true });
    const observer = new ResizeObserver(remeasure);
    observer.observe(document.documentElement);
    const article = document.getElementById("note-body");
    if (article) observer.observe(article);
    document.fonts?.ready.then(remeasure).catch(() => {});
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [chapters]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setCopyError(false);
    } catch {
      setCopyError(true);
    }
  }
  const contents = (
    <nav aria-label="In this field note">
      {chapters.map((chapter, i) => (
        <a
          key={chapter.id}
          href={`#${chapter.id}`}
          aria-current={active === chapter.id ? "location" : undefined}
        >
          <span>{String(i + 1).padStart(2, "0")}</span>
          {chapter.title}
        </a>
      ))}
    </nav>
  );
  return (
    <aside className="fn-reader">
      <div
        className="fn-progress-track"
        role="progressbar"
        aria-label="Article reading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <span ref={progressBarRef} style={PROGRESS_BAR_STYLE} />
      </div>
      <div className="fn-reader-desktop">
        <p className="fn-kicker">In this field note</p>
        {contents}
      </div>
      <details className="fn-reader-mobile">
        <summary>
          In this field note <span>{progress}%</span>
        </summary>
        {contents}
      </details>
      <div className="fn-reader-actions">
        <span className="fn-kicker">{progress}% explored</span>
        <button
          onClick={copyLink}
          aria-label={copied ? "Link copied" : "Copy article link"}
        >
          {copied ? <Check size={14} /> : <LinkIcon size={14} />}
        </button>
        <a href="#note-top" aria-label="Back to article top">
          <ArrowUp size={14} />
        </a>
      </div>
      {help && (
        <div className="fn-keys" role="dialog" aria-label="Keyboard shortcuts">
          <p className="fn-kicker">Keyboard</p>
          <dl>
            <dt>j</dt>
            <dd>next section</dd>
            <dt>k</dt>
            <dd>previous section</dd>
            <dt>← →</dt>
            <dd>step through a focused game replay</dd>
            <dt>?</dt>
            <dd>toggle this card</dd>
          </dl>
          <p className="fn-keys-hint">
            {kind === "chess"
              ? "Some terminals understand more than one command. One of them gets you disqualified."
              : kind === "markets"
                ? "Some titles respond to pressure."
                : "Look closely."}
          </p>
        </div>
      )}
      {copyError && (
        <p className="fn-caption" role="status">
          Copy the address from your browser to share this note.
        </p>
      )}
    </aside>
  );
}

export function EndNote({ kind }: { kind: "markets" | "chess" | "other" }) {
  return <div className="fn-endnote"><SecretRoom kind={kind} /></div>;
}
