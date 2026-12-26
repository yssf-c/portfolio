"use client";

import { useSyncExternalStore } from "react";
import { INK_PAIRS, inksFor } from "@/lib/halftone";

/** Whether the page is on dark paper, read from the class the theme switch sets. */
export function useDarkPaper() {
  return useSyncExternalStore(
    (onChange) => {
      const observer = new MutationObserver(onChange);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      return () => observer.disconnect();
    },
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}

const pictures = new Map<string, Promise<HTMLImageElement>>();
/** A decoded picture, ready to draw. Kept, so a drink prints at once the second time. */
export function loadPicture(src: string) {
  let picture = pictures.get(src);
  if (!picture) {
    picture = new Promise((resolve, reject) => {
      const image = new window.Image();
      image.onload = () => resolve(image);
      image.onerror = () => { pictures.delete(src); reject(new Error(`Could not load ${src}`)); };
      image.src = src;
    });
    pictures.set(src, picture);
  }
  return picture;
}

/** The app's ink picker: each pair as two overprinted dots. */
export function InkPicker({ name, value, onChange }: { name: string; value: number; onChange: (index: number) => void }) {
  const dark = useDarkPaper();
  return (
    <fieldset className="mug-inks">
      <legend>Pick your inks</legend>
      <div>
        {INK_PAIRS.map((pair, index) => {
          const [first, second] = inksFor(pair, dark);
          return (
            <label key={pair.id} title={pair.name}>
              <input type="radio" name={name} checked={value === index} onChange={() => onChange(index)} />
              <span className="mug-ink-dots" aria-hidden="true"><i style={{ background: first }} /><i style={{ background: second }} /></span>
              <span className="sr-only">{pair.name}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
