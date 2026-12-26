"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { INK_PAIRS, dotPitch, inksFor, liftFor, separate, slipFor } from "@/lib/halftone";
import { DRINKS, SHELF, type DrinkId } from "@/components/projects/mugshot-drinks";
import { InkPicker, loadPicture, useDarkPaper } from "@/components/projects/mugshot-inks";

/** The app's own sample journal for November, which starts on a Sunday. */
const PLAN: DrinkId[][] = [
  ["ribbed"], ["americano", "mango"], ["americano"], ["coldbrew"], ["americano", "foam"], ["strawberry", "ribbed"], [],
  ["dalgona"], ["americano", "ube"], ["swirl"], ["americano", "foam"], ["americano", "ribbed"], ["coldbrew", "mango"], ["ribbed"],
  ["americano", "strawberry"], ["coldbrew", "foam"], ["americano", "ribbed"], ["foam", "pistachio"], ["americano"], ["cup"], ["mocha", "black"],
  [], ["americano", "layered"], ["strawberry"], ["caramel", "foam"], ["americano"], ["coldbrew", "ube"], ["coldbrew", "mango", "cup"],
  [], [],
];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TIMES = [["8:10 am"], ["8:10 am", "1:15 pm"], ["8:10 am", "11:40 am", "3:05 pm"]];
const ACTIVE_LIMIT = 400;

const drinkIndex = (id: DrinkId) => DRINKS.findIndex((drink) => drink.id === id);

export function MugshotMonth() {
  const [pair, setPair] = useState(0);
  const [day, setDay] = useState(27);
  const dark = useDarkPaper();
  const gridRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const cups = useMemo(() => PLAN[day].map((id, i, all) => ({ ...DRINKS[drinkIndex(id)], time: TIMES[all.length - 1][i] })), [day]);
  const total = cups.reduce((sum, cup) => sum + cup.caffeine, 0);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: "120px" });
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  // Prints the sheet a day at a time, so the inks run across it like a press.
  useEffect(() => {
    const grid = gridRef.current;
    if (!near || !grid) return;
    let frame = 0;
    let timer = 0;
    let stale = false;
    const inks = inksFor(INK_PAIRS[pair], dark);

    const print = (shelf: HTMLImageElement, canvas: HTMLCanvasElement, index: number) => {
      // Printed at twice the size at least, so small dots stay round on any screen.
      const density = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
      const size = canvas.clientWidth;
      const side = Math.round(size * density);
      const context = canvas.getContext("2d");
      if (!side || !context) return;
      canvas.width = canvas.height = side;
      const drinks = PLAN[index].slice(-3);
      const reach = drinks.length > 1 ? 0.76 : 0.98;
      const work = document.createElement("canvas");
      work.width = work.height = side;
      const pen = work.getContext("2d", { willReadFrequently: true });
      if (!pen) return;
      drinks.forEach((id, i) => {
        const cell = drinkIndex(id);
        const width = side * reach;
        const across = drinks.length > 1 ? i / (drinks.length - 1) : 0.5;
        const x = across * (side - width);
        const y = side - width - (i % 2 === 0 && drinks.length > 1 ? side * 0.2 : 0);
        pen.clearRect(0, 0, side, side);
        pen.imageSmoothingQuality = "high";
        pen.drawImage(shelf, (cell % SHELF.columns) * SHELF.cell, Math.floor(cell / SHELF.columns) * SHELF.cell, SHELF.cell, SHELF.cell, x, y, width, width);
        const pitch = dotPitch((size * reach) / 2, (size * reach) / 2, density);
        const plates = separate(pen.getImageData(0, 0, side, side), inks, { pitch, dark, lift: liftFor(size * reach) });
        const [dx, dy] = slipFor(index * 3 + i + 1, pitch);
        plates.forEach((plate, layer) => {
          pen.putImageData(plate, 0, 0);
          context.globalCompositeOperation = dark ? "screen" : "multiply";
          context.drawImage(work, layer ? 0 : dx, layer ? 0 : dy);
        });
      });
      canvas.style.opacity = "1";
    };

    const run = async () => {
      const shelf = await loadPicture(SHELF.src).catch(() => null);
      if (!shelf || stale) return;
      const queue = [...grid.querySelectorAll<HTMLCanvasElement>("canvas[data-day]")];
      cancelAnimationFrame(frame);
      const next = () => {
        for (const canvas of queue.splice(0, 2)) print(shelf, canvas, Number(canvas.dataset.day));
        if (queue.length) frame = requestAnimationFrame(next);
      };
      next();
    };
    void run();
    let last = grid.clientWidth;
    const resize = new ResizeObserver(() => {
      if (Math.abs(grid.clientWidth - last) < 2) return;
      last = grid.clientWidth;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void run(), 150);
    });
    resize.observe(grid);
    return () => { stale = true; cancelAnimationFrame(frame); window.clearTimeout(timer); resize.disconnect(); };
  }, [near, pair, dark]);

  return (
    <div className="mug-month">
      <div>
        <div className="mug-month-head">
          <p className="mug-month-name" aria-hidden="true">Nov</p>
          <InkPicker name="month-inks" value={pair} onChange={setPair} />
        </div>
        <div className="mug-week" aria-hidden="true">{DAYS.map((label) => <span key={label}>{label[0]}</span>)}</div>
        <div ref={gridRef} className="mug-grid" role="group" aria-label="November, a sample journal">
          {PLAN.map((drinks, index) => (
            <button key={index} type="button" aria-pressed={day === index} disabled={!drinks.length} onClick={() => setDay(index)} onPointerEnter={(event) => event.pointerType === "mouse" && drinks.length && setDay(index)}
              aria-label={`November ${index + 1}${drinks.length ? `, ${drinks.map((id) => DRINKS[drinkIndex(id)].name).join(" and ")}` : ", nothing logged"}`}>
              {drinks.length > 0 && <canvas data-day={index} aria-hidden="true" />}
              <span>{index + 1}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mug-ticket" aria-live="polite">
        <p className="mug-ticket-day">{DAYS[day % 7]} {day + 1}</p>
        <p className="mug-ticket-sum">{cups.length === 1 ? "One print" : cups.length === 2 ? "Two prints" : "Three prints"}, {total} mg</p>
        <ul>{cups.map((cup) => <li key={cup.time}><span>{cup.name}</span><span>{cup.time}, {cup.caffeine} mg</span></li>)}</ul>
        <div className="mug-meter" aria-hidden="true"><span style={{ width: `${Math.min(100, (total / ACTIVE_LIMIT) * 100)}%` }} /></div>
        <p className="mug-ticket-limit">{total} of {ACTIVE_LIMIT} mg</p>
      </div>
    </div>
  );
}
