"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { SerializableProject } from "@/components/project-detail";
import { Facts, Hero, ProjectPage, Rows, Section, TabList } from "@/components/projects/case-study-chrome";
import { AmbientScene } from "@/components/projects/ambient-scene";
import { LayeredIcon } from "@/components/projects/layered-icon";
import { LivingPainting } from "@/components/projects/living-painting";

const APP_STORE = "https://apps.apple.com/app/id6779811163";

const VIEWS = [
  { id: "today", label: "On view today", src: "home", title: "One painting a day, free.", text: "The home screen hangs a different work every day, to enjoy full screen.", alt: "Gallery Glow’s Apple TV home screen with The Creation of Adam as the free painting of the day" },
  { id: "artists", label: "The artists", src: "artist", title: "Twenty-one works by twenty artists.", text: "Botticelli to Hopper, each with its story, its date and a frame that lights up when the remote lands on it.", alt: "Gallery Glow’s page for Claude Monet with two framed paintings" },
  { id: "ambient", label: "Ambient scenes", title: "Color for a quiet room.", text: "Five slow gradients for when you want light rather than a picture. This is the real thing, not a video." },
];

export function GalleryGlowExperience({ project }: { project: SerializableProject }) {
  const [selected, setSelected] = useState(0);
  const view = VIEWS[selected];
  return <ProjectPage id="gallery-glow" theme="gallery-theme">
    <Hero
      layout="stacked"
      mark={<Image src="/gallery-glow/icon.png" alt="" width={34} height={34} />}
      name="Gallery Glow"
      title={<>A space for art.<br />A moment for you.</>}
      lede="Gallery Glow turns an Apple TV into a small, quiet gallery. In version 1.1 the paintings come alive: the water moves, the weather changes, and the light follows the sun. Try one."
      actions={<>
        <a href={APP_STORE} target="_blank" rel="noopener noreferrer" className="pp-button">Get it for Apple TV<span><ArrowUpRight size={16} /></span></a>
        <a href={project.link} target="_blank" rel="noopener noreferrer" className="pp-link">Visit the website<ArrowUpRight size={14} /></a>
        <a href="https://github.com/yssf-c/Gallery-Glow" target="_blank" rel="noopener noreferrer" className="pp-link">Source on GitHub<ArrowUpRight size={14} /></a>
      </>}
      meta="Free on the App Store · Live paintings and twelve new works arrive with version 1.1"
      visual={<LivingPainting />}
    />

    <Facts items={[
      ["Platform", "Apple TV"],
      ["On the walls", "21 paintings, 20 artists, 5 ambient scenes"],
      ["Year", project.timeline ?? "2026"],
      ["Built with", project.technologies.join(", ")],
    ]} />

    <Section id="live" title="How a painting moves">
      <p>Nothing here is a video. Every frame is the original painting, pushed around by one Metal shader on the Apple TV. The version above is that shader, ported to run in your browser.</p>
      <Rows items={[
        ["A map for each", "Every painting has a motion map that says what is sky, what is water and what the wind can reach. It stops short of faces, boats and trees, so they hold still while the sea behind them doesn’t. Switch to Motion map to see it."],
        ["Real daylight", "On the television, the sun in the painting rises and sets with yours. The shader warms the clouds, lays a path of light on the water and cools the whole canvas at night."],
        ["Real weather", "It can follow the forecast where you are. Rain streaks the glass and rings the water. In a winter landscape it snows."],
        ["Brushwork first", "Paint never travels more than a few pixels, and never from one material into another, so the strokes stay the painter’s."],
      ]} />
    </Section>

    <Section id="collection" title="Inside the app" wide={<>
      <TabList label="Gallery Glow views" prefix="gallery" items={VIEWS} selected={selected} onSelect={setSelected} />
      <div id="gallery-panel" role="tabpanel" aria-labelledby={`gallery-tab-${view.id}`} tabIndex={0}>
        <div className="glow-tv">
          {view.src
            ? <Image key={view.src} src={`/gallery-glow/${view.src}.webp`} alt={view.alt ?? ""} width={1600} height={900} sizes="(max-width: 860px) 90vw, 1120px" />
            : <AmbientScene />}
        </div>
        <p className="pp-caption"><strong>{view.title}</strong> {view.text}</p>
      </div>
    </>}>
      <p>The interface stays small and dark, so each painting can have the whole room.</p>
    </Section>

    <Section id="craft" title="Behind the frame" wide={
      <figure className="glow-icon-figure">
        <LayeredIcon />
        <figcaption><strong>Five o’clock.</strong> The new icon is a haystack in late sun, painted in code, stroke by stroke. Apple TV icons are built in layers, so the stack, the sun and the field drift apart as you move across it.</figcaption>
      </figure>
    }>
      <Rows items={[
        ["Made for the remote", "Right for Live, left for the original, down to change the weather. With the painting above selected, your arrow keys do the same."],
        ["On the home screen", "A Top Shelf extension brings the collection to the Apple TV home screen, with artwork and artist credits."],
        ["One purchase", "The daily painting is free. A one-time unlock opens every painting and every scene. No accounts, no ads, no subscription."],
      ]} />
    </Section>
  </ProjectPage>;
}
