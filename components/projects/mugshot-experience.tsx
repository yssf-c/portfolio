import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { SerializableProject } from "@/components/project-detail";
import { Facts, Hero, ProjectPage, Rows, Section } from "@/components/projects/case-study-chrome";
import { MugshotMonth, MugshotPress } from "@/components/projects/lazy-client";

/* Each screen stands on one flat ink, as in the app's own store pictures. */
const SCREENS = [
  { id: "camera", tone: "pink", title: "See it before you take it.", text: "The camera is already a print, live, in the inks you picked.", alt: "Mugshot’s camera showing a coffee cup and a laptop as a live pink and blue halftone print" },
  { id: "day", tone: "blue", title: "Lay out your day.", text: "Drag the prints where you like them. A ticket keeps the time and the caffeine.", alt: "Mugshot’s day page with three overlapping prints and a list of drinks, times and caffeine" },
  { id: "poster", tone: "green", title: "Hang up the month.", text: "Every cup you had, set as one poster to save or share.", alt: "A Mugshot poster reading 46 cups in October, with every drink printed in orange and green" },
  { id: "caffeine", tone: "cyan", title: "What’s left at bedtime?", text: "An estimate of the caffeine still in you, now and at eleven.", alt: "Mugshot’s caffeine page, a chart made of dots that falls towards bedtime" },
];

export function MugshotExperience({ project }: { project: SerializableProject }) {
  return <ProjectPage id="mugshot" theme="mugshot-theme">
    <Hero
      mark={<Image src="/mugshot/icon.png" alt="" width={34} height={34} />}
      name="Mugshot"
      title="Your day in coffee, in print."
      lede="Photograph a drink and Mugshot cuts it out, works out what it is, and prints it in two inks on a sheet for the month. This is the app’s own press, running in your browser."
      actions={<a href={project.link} target="_blank" rel="noopener noreferrer" className="pp-button">Visit the website<ArrowUpRight size={17} /></a>}
      meta="Version 3.0 for iPhone, iPad and Android · On its way to the stores"
      visual={<MugshotPress />}
    />

    <Facts items={[
      ["Platforms", "iPhone, iPad, Android"],
      ["First released", project.timeline ?? "2026"],
      ["Data", "On the device, no account"],
      ["Built with", project.technologies.join(", ")],
    ]} />

    <Section id="ritual" title="How it works">
      <ol className="pp-steps">
        <li><strong>Photograph the cup.</strong>It is lifted out of the picture and matched against 26 drinks. No photo? There are 22 ready-cut ones on the shelf.</li>
        <li><strong>Pick two inks and print it.</strong>One plate carries the colour, the other the shadows. They never land in quite the same place, so no two prints are alike.</li>
        <li><strong>File it on the sheet.</strong>The month fills up a cup at a time, with a running total of the caffeine.</li>
      </ol>
    </Section>

    <Section id="sheet" title="A month on one sheet" wide={<MugshotMonth />}>
      <p>Every print is kept as a photo and separated again when it is drawn. Change the inks and the whole month goes back through the press.</p>
    </Section>

    <Section id="screens" title="In the app" wide={
      <ul className="mug-screens">
        {SCREENS.map((screen) => <li key={screen.id} data-tone={screen.tone}>
          <div><h3>{screen.title}</h3><p>{screen.text}</p></div>
          <Image src={`/mugshot/app/${screen.id}.webp`} alt={screen.alt} width={720} height={1565} sizes="(max-width: 640px) 80vw, (max-width: 1000px) 44vw, 260px" />
        </li>)}
      </ul>
    } />

    <Section id="craft" title="How it’s built">
      <Rows items={[
        ["One press", "The halftone is a few hundred lines of C, compiled into the app. The live camera, the prints, the posters and the share cards all go through it."],
        ["Naming the drink", "A small vision model and the words printed on the cup agree on a name, on the phone, without a connection."],
        ["Cutting it out", "Apple’s Vision on iPhone and iPad, ML Kit on Android."],
        ["Its own look", "Version 3 is a rewrite in Flutter with no Material or Cupertino parts. Square borders, flat inks and two typefaces do all the work."],
        ["Around the app", "Home screen widgets in WidgetKit, and caffeine saved to Apple Health if you ask for it."],
      ]} />
    </Section>
  </ProjectPage>;
}
