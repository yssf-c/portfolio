"use client";

import Image from "next/image";
import type { PointerEvent } from "react";

const LAYERS = [
  { id: "back", depth: -14 },
  { id: "middle", depth: 10 },
  { id: "front", depth: 34 },
];

/** The tvOS app icon as the television shows it: three layers that part as it tilts. */
export function LayeredIcon() {
  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--x", (((event.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
    event.currentTarget.style.setProperty("--y", (((event.clientY - box.top) / box.height) * 2 - 1).toFixed(3));
    event.currentTarget.dataset.held = "";
  };
  const settle = (event: PointerEvent<HTMLDivElement>) => {
    delete event.currentTarget.dataset.held;
    event.currentTarget.style.setProperty("--x", "0");
    event.currentTarget.style.setProperty("--y", "0");
  };
  return (
    <div className="glow-icon" onPointerMove={tilt} onPointerLeave={settle} onPointerCancel={settle} role="img" aria-label="The Gallery Glow icon, a haystack at sunset in thick brushstrokes">
      <div>
        {LAYERS.map((layer) => <Image key={layer.id} src={`/gallery-glow/icon-${layer.id}.webp`} alt="" width={1000} height={600} sizes="(max-width: 640px) 90vw, 460px" style={{ "--depth": layer.depth } as React.CSSProperties} />)}
      </div>
    </div>
  );
}
