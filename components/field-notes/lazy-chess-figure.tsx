"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// Placeholders take the height of the figure they stand in for.
const reserve = { minHeight: "var(--cl-min-h)" };

const loading = () => (
  <div className="ml-loading" style={reserve}>
    Preparing the figure…
  </div>
);

const YouAreTheModel = dynamic(() => import("./chess-lab").then((m) => m.YouAreTheModel), { loading, ssr: false });
const ParserLab = dynamic(() => import("./chess-lab").then((m) => m.ParserLab), { loading, ssr: false });
const GameReplay = dynamic(() => import("./chess-lab").then((m) => m.GameReplay), { loading, ssr: false });
const RunResults = dynamic(() => import("./chess-lab").then((m) => m.RunResults), { loading, ssr: false });
const FalseStart = dynamic(() => import("./chess-v3").then((m) => m.FalseStart), { loading, ssr: false });
const RetryTrace = dynamic(() => import("./chess-v3").then((m) => m.RetryTrace), { loading, ssr: false });
const ToolIncident = dynamic(() => import("./chess-v3").then((m) => m.ToolIncident), { loading, ssr: false });
const ForfeitFlip = dynamic(() => import("./chess-charts").then((m) => m.ForfeitFlip), { loading, ssr: false });
const DecisionFlow = dynamic(() => import("./chess-charts").then((m) => m.DecisionFlow), { loading, ssr: false });
const PriceOfThinking = dynamic(() => import("./chess-charts").then((m) => m.PriceOfThinking), { loading, ssr: false });
const LatencyStrip = dynamic(() => import("./chess-charts").then((m) => m.LatencyStrip), { loading, ssr: false });
const RunTimeline = dynamic(() => import("./chess-charts").then((m) => m.RunTimeline), { loading, ssr: false });

// Each figure with its rendered height in px below and above 768px wide, so
// the placeholder holds about the same space and the article doesn't jump.
const FIGURES = {
  model: [<YouAreTheModel key="model" />, 814, 635],
  parsers: [<ParserLab key="parsers" />, 938, 830],
  replay: [<GameReplay key="replay" initialCohort="v3" />, 1030, 900],
  results: [<RunResults key="results" initialCohort="v3" />, 915, 831],
  falsestart: [<FalseStart key="falsestart" />, 1066, 603],
  retry: [<RetryTrace key="retry" />, 1259, 783],
  tool: [<ToolIncident key="tool" />, 890, 658],
  flip: [<ForfeitFlip key="flip" />, 1036, 620],
  flow: [<DecisionFlow key="flow" />, 939, 665],
  price: [<PriceOfThinking key="price" />, 429, 568],
  latency: [<LatencyStrip key="latency" />, 403, 584],
  timeline: [<RunTimeline key="timeline" />, 575, 636],
} satisfies Record<string, [ReactNode, number, number]>;

export type ChessFigureName = keyof typeof FIGURES;

export function ChessFigure({ name }: { name: ChessFigureName }) {
  const [figure, narrow, wide] = FIGURES[name];
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  // The margin matches the figure's own, and collapses into it once it loads.
  const style = {
    "--cl-min-h": `calc(${wide}px + clamp(0px, (768px - 100vw) * 1000, 1px) * ${narrow - wide})`,
    marginBlock: "38px",
  } as CSSProperties;
  return (
    <div ref={ref} style={style}>
      {ready ? (
        figure
      ) : (
        <button className="ml-loading" style={reserve} onClick={() => setReady(true)}>
          Load interactive figure <span>↗</span>
        </button>
      )}
    </div>
  );
}
