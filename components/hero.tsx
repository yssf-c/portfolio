"use client";

import { useCallback, useState, type CSSProperties } from "react";
import { HeroMesh, type MeshStats } from "@/components/hero-mesh";
import { LocalTime } from "@/components/local-time";

export function Hero() {
  const [stats, setStats] = useState<MeshStats | null>(null);
  const handleStats = useCallback((next: MeshStats) => setStats(next), []);
  // Once the mesh has drawn, follow its letters exactly: it keeps its layout
  // through small height changes that the CSS estimate would track.
  const [layout, setLayout] = useState<{ size: number; centerY: number } | null>(null);
  const handleLayout = useCallback(({ size, centerY }: { size: number; centerY: number }) => setLayout({ size, centerY }), []);
  const overlayStyle = layout
    ? ({ "--hero-size": `${layout.size}px`, "--hero-center": `${layout.centerY}px` } as CSSProperties)
    : undefined;

  return (
    <section id="home" className="relative h-[100svh] min-h-[560px] overflow-hidden bg-background">
      <h1 className="sr-only">Youssef Chouay</h1>

      {/* YC · AY, triangulated */}
      <HeroMesh left="YC" right="AY" onLayout={handleLayout} onStats={handleStats} />

      {/* Fade the mesh into the page below */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40"
        style={{ background: "linear-gradient(to bottom, transparent, hsl(var(--background)))" }}
      />

      {/* Server-rendered and placed in CSS to match the mesh's letters (see .hero-overlay
          in app/home.css), so the text paints with the page instead of after the mesh. */}
      <div className="hero-overlay pointer-events-none absolute inset-0" style={overlayStyle}>
        {/* Arabic name, in the gap between the letters */}
        <div className="hero-arabic hero-enter absolute flex flex-col items-center">
          <span className="arabic-bracket text-[0.6em] leading-none" aria-hidden="true">「</span>
          <span className="font-arabic leading-[1.25] text-[hsl(var(--gold))]" lang="ar" dir="rtl">يوسف</span>
          <span className="font-arabic leading-[1.25] text-[hsl(var(--gold))]" lang="ar" dir="rtl">شواي</span>
          <span className="arabic-bracket text-[0.6em] leading-none" aria-hidden="true">」</span>
        </div>

        {/* Name and roles */}
        <div className="hero-roles hero-enter absolute inset-x-0 px-6 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-[hsl(var(--foreground-muted))] md:text-sm">
            YOUSSEF [CHOUAY] ↓
          </p>
          <p className="mx-auto mt-4 max-w-md text-sm font-light text-[hsl(var(--foreground-muted))] md:text-base">
            software engineer, AI researcher and graph theory enthusiast
          </p>
        </div>

        {/* What the drawing is */}
        <div
          className="hero-caption hero-enter pointer-events-none absolute bottom-8 left-6 hidden max-w-[17rem] font-mono text-[11px] leading-relaxed text-[hsl(var(--foreground-subtle))] lg:left-10 lg:block xl:left-12"
          data-guide-skip
        >
          <p className="text-[hsl(var(--foreground-muted))]">
            <span className="tabular-nums">{stats ? stats.vertices.toLocaleString("en-CA") : "…"}</span> vertices,{" "}
            <span className="tabular-nums">{stats ? stats.triangles.toLocaleString("en-CA") : "…"}</span> triangles
          </p>
          <p className="mt-1">
            A Delaunay triangulation of my initials. Move to add a vertex, click to keep it.
          </p>
        </div>

        <div
          className="hero-caption hero-enter pointer-events-none absolute bottom-8 right-6 hidden text-right font-mono text-[11px] leading-relaxed text-[hsl(var(--foreground-subtle))] lg:right-10 lg:block xl:right-12"
          data-guide-skip
        >
          <p className="text-[hsl(var(--foreground-muted))]">
            Ottawa <LocalTime />
          </p>
          <p className="mt-1">45.42° N, 75.70° W</p>
        </div>
      </div>
    </section>
  );
}
