import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";
import type { SerializableProject } from "@/components/project-detail";
import { AtlasWorkflow, RamelliOrb, RamelliTour } from "@/components/projects/lazy-client";
import { IPad, IPhone, MacBook } from "@/components/projects/device-frames";
import { PROVIDERS } from "@/components/projects/provider-icons";
import { Facts, Hero, ProjectPage, ReducedMotion, Section } from "@/components/projects/case-study-chrome";

/* The launch build of the iOS app against the one before it (llmchat #286). `left` is what remains of the work. */
const SPEED = [
  { value: "39%", label: "faster to open a conversation", left: 61 },
  { value: "31%", label: "less work to stream an answer", left: 69 },
  { value: "86%", label: "less work to refresh the sidebar", left: 14 },
  { value: "19 → 1", label: "stalls while typing, at most", left: 5 },
];

/* The app icon: three overprinted gears, in its light and dark versions. */
function RamelliIcon() {
  return <>
    <Image src="/ramelli/icon-light.png" alt="" width={34} height={34} className="dark:hidden" />
    <Image src="/ramelli/icon-dark.png" alt="" width={34} height={34} className="hidden dark:block" />
  </>;
}

export function RamelliExperience({ project }: { project: SerializableProject }) {
  return <ReducedMotion><ProjectPage id="ramelli" theme="atlas-theme">
    <Hero
      layout="stacked"
      mark={<RamelliIcon />}
      name="Ramelli"
      title={<>Ask any model anything. <span>Now from your pocket.</span></>}
      lede="Ramelli puts 57 AI models from 13 companies behind one conversation. It began on the web. Now there is a native app for iPhone and iPad, rebuilt around a single field."
      actions={<a href={project.link} target="_blank" rel="noopener noreferrer" className="pp-button">Open Ramelli<ArrowUpRight size={16} /></a>}
      meta="On the web today · iPhone and iPad app on its way to the App Store · Previously AtlasLLM"
      visual={<div className="ram-hero">
        <div className="ram-hero-pad"><IPad src="/ramelli/ipad/compare" alt="Ramelli on iPad with two models answering the same question side by side" priority sizes="(max-width: 900px) 92vw, 960px" /></div>
        <div className="ram-hero-phone"><IPhone src="/ramelli/phone/home" alt="Ramelli on iPhone, open on its question field" sizes="(max-width: 900px) 34vw, 270px" /></div>
      </div>}
    />

    <Facts items={[
      ["Models", "57, from 13 companies"],
      ["On", "Web, iPhone and iPad"],
      ["Modes", "Chat, Web search, Pro Search, Deep Research"],
      ["Built with", project.technologies.join(", ")],
    ]} />

    <Section id="overview" title="The idea">
      <p>The best model changes every few weeks, and it is rarely the same one for every question. Ramelli keeps them all in one place: switch halfway through a thread, compare answers side by side, or hand the question to a research engine that plans, searches and checks itself.</p>
      <p>Chats stay on the device first and sync live between web, phone and tablet through Convex.</p>
    </Section>

    <Section id="app" title="On iPhone and iPad" wide={<RamelliTour />}>
      <p>The app is written in Swift and UIKit, not wrapped around the website. Markdown, math, code and diagrams are all drawn natively, and the bars and sheets are the system’s own Liquid Glass.</p>
    </Section>

    <Section id="waiting" title="While it works" wide={<RamelliOrb />}>
      <p>Waiting for an answer shouldn’t look like a spinner. A globe of 66 dots takes the shape of what is going on, and the same dots travel from one shape to the next. When the answer starts, they settle into its first line.</p>
    </Section>

    <Section id="speed" title="Speed" wide={<>
      <ul className="ram-speed">
        {SPEED.map((item) => <li key={item.label}>
          <p><strong>{item.value}</strong>{item.label}</p>
          <span aria-hidden="true"><i style={{ "--left": item.left / 100 } as CSSProperties} /></span>
        </li>)}
      </ul>
      <p className="pp-note">The launch build of the iOS app against the version before it. Each bar is what is left of the time, work or stalls.</p>
    </>}>
      <p>A chat app is mostly text arriving, scrolling and being typed. The launch build was measured on exactly those moments, then taken apart until they stopped getting in the way.</p>
    </Section>

    <Section id="workflow" title="The research engine" wide={<AtlasWorkflow />}>
      <p>Each request runs as a graph of tasks in a custom, type-safe workflow engine, <code>@repo/orchestrator</code>, with dependencies, retries, timeouts and parallel fan-out.</p>
      <p>A router picks one of four flows. Deep Research plans its searches, runs them in parallel, and loops a reflector back to the planner until the answer holds up. Pick a mode below to follow a request through it.</p>
    </Section>

    <Section id="web" title="On the web" wide={<MacBook src="/ramelli/web/home" alt="Ramelli’s website: one large question field with a model picker and four suggestions" sizes="(max-width: 1168px) 92vw, 1120px" />}>
      <p>The website was rebuilt around the same field: no sidebar, no cards, no message bubbles. A question becomes the title of its page, and the answers follow as text.</p>
    </Section>

    <Section id="models" title="The models" wide={
      <ul className="ramelli-providers">
        {PROVIDERS.map(({ name, Icon, mono }) => <li key={name}><Icon size={22} className={mono ? "text-foreground" : undefined} />{name}</li>)}
      </ul>
    }>
      <p>Thirteen companies, reached through one OpenRouter layer. Or bring your own key.</p>
    </Section>
  </ProjectPage></ReducedMotion>;
}
