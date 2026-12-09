import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { Hero } from "@/components/hero";
import { About } from "@/components/about";
import { Education } from "@/components/education";
import { Experience } from "@/components/experience";
import { Projects } from "@/components/projects";
import { BlogSection } from "@/components/blog-section";
import { CurrentListen } from "@/components/current-listen";
import { Footer } from "@/components/footer";
import { AskInput } from "@/components/ask-input";
import { PageTransition } from "@/components/page-transition";
import { SmoothScroll } from "@/components/smooth-scroll";
import { Preloader } from "@/components/preloader";
import { JsonLd } from "@/components/json-ld";
import { jsonLdGraph, personSchema, websiteSchema, SITE_URL } from "@/lib/seo";
import { getCitationSources } from "@/lib/site-knowledge";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default async function Home() {
  // Read at build time; the chat links its answers to these.
  const citationSources = await getCitationSources();

  return (
    <>
      {/* Outside the transition wrapper, which starts transparent */}
      <Preloader />
      <PageTransition>
        <JsonLd
          data={jsonLdGraph(personSchema, websiteSchema, {
            "@type": "ProfilePage",
            "@id": `${SITE_URL}/#profilepage`,
            url: SITE_URL,
            mainEntity: { "@id": `${SITE_URL}/#person` },
            isPartOf: { "@id": `${SITE_URL}/#website` },
          })}
        />
        <SmoothScroll />
        <div className="relative z-10 min-h-screen bg-background">
          {/* Grain overlay */}
          <div className="grain-overlay" />

          {/* Navigation */}
          <Navbar />

          {/* Everything above the footer is one sheet; the footer shows from under it as it lifts away */}
          <main id="main-content" className="page-sheet">
            <Hero />

            <About />

            <Education />

            <Experience />

            <Projects />

            <BlogSection />

            <CurrentListen />
          </main>

          <Footer />

          {/* Floating chat input, a landmark of its own now that it sits outside <main> */}
          <aside aria-label="Site guide">
            <AskInput sources={citationSources} />
          </aside>
        </div>
      </PageTransition>
    </>
  );
}
