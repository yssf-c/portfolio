"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { GLOBE_CHANGE_MS, GLOBE_SIZE, mixGlobe, readGlobe, stillMoment, type GlobeState, type Mark } from "@/lib/ramelli-globe";
import { whileVisible } from "@/lib/webgl";

const STATES: { id: GlobeState; label: string; text: string }[] = [
  { id: "thinking", label: "Thinking", text: "Ripples pass over the globe." },
  { id: "searching", label: "Searching", text: "It shrinks, and grows a ring that looks around." },
  { id: "reading", label: "Reading", text: "It flattens into a page, read line by line." },
  { id: "analyzing", label: "Analyzing", text: "Two strands wind around each other." },
  { id: "writing", label: "Writing", text: "It runs out to the right, like a sentence." },
  { id: "summarizing", label: "Summarizing", text: "Everything is drawn in to the middle." },
  { id: "listening", label: "Listening", text: "Eleven bars rise and fall with a voice." },
  { id: "syncing", label: "Syncing", text: "A light travels around as it turns." },
];
const TOUR_MS = 3200;

/** Ramelli's waiting mark, sixteen times its size. The same 66 dots make every shape. */
export function RamelliOrb() {
  const reduced = Boolean(useReducedMotion());
  const [selected, setSelected] = useState(0);
  const [touring, setTouring] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shownRef = useRef<{ state: GlobeState; from: Mark[] | null; since: number }>({ state: STATES[0].id, from: null, since: 0 });
  const [inView, setInView] = useState(false);
  const state = STATES[selected];

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const read = (at: number) => {
      const { state: shown, from, since } = shownRef.current;
      const dots = readGlobe(shown, at);
      return from && at < since + GLOBE_CHANGE_MS ? mixGlobe(from, dots, (at - since) / GLOBE_CHANGE_MS) : dots;
    };
    const now = performance.now();
    if (shownRef.current.state !== state.id) shownRef.current = { state: state.id, from: read(now), since: now };
    const draw = (dots: Mark[]) => {
      const side = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1));
      if (!side) return;
      if (canvas.width !== side) canvas.width = canvas.height = side;
      const scale = side / GLOBE_SIZE;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, GLOBE_SIZE, GLOBE_SIZE);
      context.fillStyle = getComputedStyle(canvas).color;
      for (const { x, y, r, a } of dots) {
        if (a < 0.02) continue;
        context.globalAlpha = a;
        context.beginPath();
        context.arc(x, y, r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };
    return whileVisible(canvas, 60, () => draw(reduced ? readGlobe(state.id, stillMoment(state.id)) : read(performance.now())));
  }, [state.id, reduced]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.4 });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!touring || !inView || reduced) return;
    const timer = window.setInterval(() => setSelected((index) => (index + 1) % STATES.length), TOUR_MS);
    return () => window.clearInterval(timer);
  }, [touring, inView, reduced]);

  return (
    <div className="ram-orb">
      <div className="ram-orb-stage"><canvas ref={canvasRef} aria-hidden="true" /></div>
      <div>
        <div className="ram-orb-states" role="group" aria-label="What the app is doing">
          {STATES.map((item, index) => <button key={item.id} type="button" aria-pressed={selected === index} onClick={() => { setSelected(index); setTouring(false); }}>{item.label}</button>)}
        </div>
        <p className="ram-orb-text">{state.text}</p>
        <button type="button" className="ram-orb-tour motion-reduce:hidden" onClick={() => setTouring((value) => !value)} data-guide-skip>{touring ? "Pause the tour" : "Play the tour"}</button>
      </div>
    </div>
  );
}
