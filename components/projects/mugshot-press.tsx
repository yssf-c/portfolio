"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { INK_PAIRS, dotPitch, inksFor, separate, slipFor } from "@/lib/halftone";
import { DRINKS, SHELF } from "@/components/projects/mugshot-drinks";
import { InkPicker, loadPicture, useDarkPaper } from "@/components/projects/mugshot-inks";

const FIRST = 2; // the flat white
const drinkSrc = (index: number) => `/mugshot/drinks/${DRINKS[index].id}.webp`;

/** The largest type that keeps the longest word inside the sheet. */
const nameSize = (name: string) => Math.min(21, 92 / (Math.max(...name.split(" ").map((word) => word.length)) * 0.83));

/**
 * The press from the app, running in the browser. The photo is separated into
 * two plates, and each is wiped onto the sheet in turn, slightly off register.
 * Pointing at the sheet pulls the plates apart to show how the print is made.
 */
export function MugshotPress() {
  const [drink, setDrink] = useState(FIRST);
  const [pair, setPair] = useState(0);
  const [photo, setPhoto] = useState<{ src: string } | null>(null);
  const [printed, setPrinted] = useState(0);
  const [problem, setProblem] = useState(false);
  const dark = useDarkPaper();
  const sheetRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLCanvasElement>(null);
  const secondRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const src = photo?.src ?? drinkSrc(drink);
  const name = photo ? "Yours" : DRINKS[drink].name;
  const [inkA] = inksFor(INK_PAIRS[pair], dark);

  useEffect(() => {
    let stale = false;
    const print = async (animate: boolean) => {
      const image = await loadPicture(src).catch(() => null);
      const canvas = firstRef.current;
      const other = secondRef.current;
      if (stale || !canvas || !other) return;
      if (!image) return setProblem(true);
      if (!canvas.clientWidth) return;
      const density = 2; // printed at twice the size at least, so dots stay round on any screen
      const width = Math.round(canvas.clientWidth * density);
      const height = Math.round(canvas.clientHeight * density);
      const scale = photo ? Math.max(width / image.width, height / image.height) : Math.min(width / image.width, height / image.height);
      const work = document.createElement("canvas");
      work.width = width;
      work.height = height;
      const context = work.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.imageSmoothingQuality = "high";
      const w = image.width * scale;
      const h = image.height * scale;
      context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
      const pitch = dotPitch(w / density, h / density, density);
      const plates = separate(context.getImageData(0, 0, width, height), inksFor(INK_PAIRS[pair], dark), { pitch, dark });
      [canvas, other].forEach((plate, i) => {
        plate.width = width;
        plate.height = height;
        plate.getContext("2d")?.putImageData(plates[i], 0, 0);
      });
      const [x, y] = slipFor(photo ? 5 : drink + 2, pitch / density);
      sheetRef.current?.style.setProperty("--slip-x", `${x.toFixed(2)}px`);
      sheetRef.current?.style.setProperty("--slip-y", `${y.toFixed(2)}px`);
      setProblem(false);
      if (animate) setPrinted((count) => count + 1);
    };
    void print(true);
    // Dots belong to the paper, so a new size is a new print, not a stretched one.
    let last = firstRef.current?.clientWidth ?? 0;
    let timer = 0;
    const resize = new ResizeObserver(() => {
      const next = firstRef.current?.clientWidth ?? 0;
      if (Math.abs(next - last) < 2) return;
      last = next;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void print(false), 150);
    });
    if (firstRef.current) resize.observe(firstRef.current);
    return () => { stale = true; window.clearTimeout(timer); resize.disconnect(); };
  }, [src, pair, dark, photo, drink]);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.src); }, [photo]);

  const pull = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const reach = box.width * 0.09;
    event.currentTarget.style.setProperty("--pull-x", `${(((event.clientX - box.left) / box.width - 0.5) * 2 * reach).toFixed(1)}px`);
    event.currentTarget.style.setProperty("--pull-y", `${(((event.clientY - box.top) / box.height - 0.5) * 2 * reach).toFixed(1)}px`);
    event.currentTarget.dataset.pulled = "";
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    delete event.currentTarget.dataset.pulled;
    event.currentTarget.style.setProperty("--pull-x", "0px");
    event.currentTarget.style.setProperty("--pull-y", "0px");
  };

  return (
    <div className="mug-press">
      <div ref={sheetRef} className="mug-sheet" data-dark={dark ? "" : undefined} data-photo={photo ? "" : undefined}
        style={{ "--ink-a": inkA, "--name-size": `${nameSize(name).toFixed(2)}cqi` } as CSSProperties}
        onPointerMove={pull} onPointerLeave={release} onPointerCancel={release} onPointerUp={(event) => event.pointerType !== "mouse" && release(event)}>
        <p className="mug-sheet-name" aria-hidden="true">{name}</p>
        <div className="mug-sheet-print" role="img" aria-label={`${photo ? "Your photo" : DRINKS[drink].name}, printed as halftone dots in ${INK_PAIRS[pair].name.toLowerCase()}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the press reads this same file, so an optimized copy would load it twice */}
          <img key={`photo-${printed}`} src={src} alt="" data-printed={printed ? "" : undefined} fetchPriority="high" />
          <canvas ref={firstRef} key="first" className="mug-plate mug-plate-a" data-run={printed % 2} data-printed={printed ? "" : undefined} />
          <canvas ref={secondRef} key="second" className="mug-plate mug-plate-b" data-run={printed % 2} data-printed={printed ? "" : undefined} />
        </div>
      </div>

      <div className="mug-press-controls" data-guide-skip>
        <InkPicker name="press-inks" value={pair} onChange={setPair} />
        <button type="button" className="mug-photo" onClick={() => fileRef.current?.click()}>Print your own photo</button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) setPhoto({ src: URL.createObjectURL(file) });
          event.target.value = "";
        }} />
      </div>
      <div className="mug-shelf" role="group" aria-label="Drinks to print" data-guide-skip>
        {DRINKS.map((item, index) => (
          <button key={item.id} type="button" aria-pressed={!photo && drink === index} aria-label={item.name} title={item.name}
            onClick={() => { setPhoto(null); setDrink(index); }}>
            <span style={{
              backgroundImage: `url(${SHELF.src})`,
              backgroundSize: `${SHELF.columns * 100}% ${SHELF.rows * 100}%`,
              backgroundPosition: `${((index % SHELF.columns) / (SHELF.columns - 1)) * 100}% ${(Math.floor(index / SHELF.columns) / (SHELF.rows - 1)) * 100}%`,
            }} />
          </button>
        ))}
      </div>
      <p className="pp-note" role="status">{problem ? "That picture could not be opened. Try a JPEG or PNG." : photo ? "Printed here in your browser. Your photo is not uploaded." : "Pick a drink to print it. Sweep across the sheet to pull the plates apart."}</p>
    </div>
  );
}
