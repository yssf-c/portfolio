import type React from "react";
import localFont from "next/font/local";
import "../project-pages.css";
import "../glui.css";

// The case studies' body face. The root layout declares it too, unpreloaded,
// for the project transition; here it is preloaded since every project page
// sets its text in it.
const caseStudyHanken = localFont({
  src: [
    { path: "../fonts/hanken-grotesk/hanken-grotesk-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/hanken-grotesk/hanken-grotesk-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/hanken-grotesk/hanken-grotesk-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/hanken-grotesk/hanken-grotesk-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-hanken",
  display: "swap",
});

const dmMono = localFont({
  src: [
    { path: "../fonts/dm-mono/dm-mono-300.woff2", weight: "300", style: "normal" },
    { path: "../fonts/dm-mono/dm-mono-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/dm-mono/dm-mono-500.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-dm-mono",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
});

// Mugshot's rounded sans, standing in for the app's SF Rounded utility type.
const nunito = localFont({
  src: [
    { path: "../fonts/nunito/nunito-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/nunito/nunito-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/nunito/nunito-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/nunito/nunito-700.woff2", weight: "700", style: "normal" },
    { path: "../fonts/nunito/nunito-800.woff2", weight: "800", style: "normal" },
    { path: "../fonts/nunito/nunito-900.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-nunito",
  display: "swap",
  preload: false,
});

// Querno's body and math faces (GUST Font License; the math font is subset to
// the demo's glyphs). Only its page uses them, so nothing preloads.
const lmRoman = localFont({
  src: [
    { path: "../fonts/latin-modern/lmroman10-regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/latin-modern/lmroman10-italic.woff2", weight: "400", style: "italic" },
    { path: "../fonts/latin-modern/lmroman10-bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-lm-roman",
  display: "swap",
  preload: false,
});

const lmMath = localFont({
  src: "../fonts/latinmodern-math-subset.woff2",
  variable: "--font-lm-math",
  display: "swap",
  preload: false,
});

const fontVariables = [caseStudyHanken.variable, dmMono.variable, nunito.variable, lmRoman.variable, lmMath.variable].join(" ");

export default function ProjectsLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // `contents` keeps the wrapper out of layout; it only carries the variables.
  return <div className={`contents ${fontVariables}`}>{children}</div>;
}
