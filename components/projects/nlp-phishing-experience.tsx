import Image from "next/image";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import type { SerializableProject } from "@/components/project-detail";
import { Facts, Hero, ProjectPage, ReducedMotion, Rows, Section } from "@/components/projects/case-study-chrome";
import { Scanner } from "@/components/projects/lazy-client";
import { preloadThemePair } from "@/components/projects/theme-preload";

const REPO_URL = "https://github.com/capstone-2024-T91/Image-Processing-and-NLP-for-Brand-Protection";
const EXTENSION_REPO_URL = "https://github.com/capstone-2024-T91/Frontend-Backend";

const PIPELINE = ["Open Gmail message", "Content script", "HTTPS request", "Flask API", "Clean the text", "Pick a model", "Badge in Gmail"];

// Lazy, so the image the theme hides is never fetched.
function Shot({ base, alt, priority = false }: { base: string; alt: string; priority?: boolean }) {
  const fetchPriority = priority ? "high" : undefined;
  const sizes = "(max-width: 860px) 90vw, 560px";
  if (priority) preloadThemePair({ src: `${base}-light.png`, alt, fill: true, sizes }, { src: `${base}-dark.png`, alt, fill: true, sizes });
  return <div className="phish-shot">
    <Image src={`${base}-light.png`} alt={alt} fill fetchPriority={fetchPriority} sizes="(max-width: 860px) 90vw, 560px" className="dark:hidden" />
    <Image src={`${base}-dark.png`} alt={alt} fill fetchPriority={fetchPriority} sizes="(max-width: 860px) 90vw, 560px" className="hidden dark:block" />
  </div>;
}

export function NLPPhishingExperience({ project }: { project: SerializableProject }) {
  return <ReducedMotion><ProjectPage id="nlp-phishing-detection" theme="phish-theme">
    <Hero
      layout="stacked"
      name="Phishing Detection"
      title="Flagging phishing emails inside Gmail."
      lede="Our capstone project: a Chrome extension that reads the email you have open, sends it to a fine-tuned classifier, and puts a Safe or Caution badge right beside the message."
      actions={<>
        <a href="#scanner" className="pp-button">Try a message<ArrowDown size={16} /></a>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="pp-link">Detector source<ArrowUpRight size={14} /></a>
        <a href={EXTENSION_REPO_URL} target="_blank" rel="noopener noreferrer" className="pp-link">Extension source<ArrowUpRight size={14} /></a>
      </>}
      visual={<div className="phish-shots">
        <figure><Shot base="/NLP-phishing/capstone" alt="Legitimate Gmail message marked Safe by the phishing detector" priority /><figcaption><i data-tone="safe" />A legitimate message, marked safe</figcaption></figure>
        <figure><Shot base="/NLP-phishing/capstone-phishing" alt="Suspicious Gmail message marked Unsafe and Dangerous by the phishing detector" priority /><figcaption><i data-tone="danger" />A phishing attempt, marked unsafe</figcaption></figure>
      </div>}
    />

    <Facts items={[
      ["Team", "Group 30, capstone"],
      ["When", project.timeline ?? "2024"],
      ["Data", "3.75M processed rows from four datasets"],
      ["Built with", project.technologies.join(", ")],
    ]} />

    <Section id="overview" title="In the inbox">
      <p>The detector is a model bench and a production service in one repository: DistilBERT and RoBERTa fine-tunes, OpenAI and Claude adapters, an Ollama route, evaluation tracked in Weights & Biases, and a Flask API that loads every model before it serves a request.</p>
      <p>The Chrome extension watches for the Gmail message you open, pulls out the body, sends it to the deployed detector, and shows the answer next to the message toolbar.</p>
    </Section>

    <Section id="scanner" title="Try a message" wide={<Scanner />}>
      <p>Every path first simplifies the message: links and punctuation come out and the case is normalized. The result goes to a classifier or model adapter that must answer phishing or safe.</p>
    </Section>

    <Section id="pipeline" title="The system" wide={
      <ol className="phish-pipeline">{PIPELINE.map(step => <li key={step}>{step}</li>)}</ol>
    }>
      <p>The architecture is deliberately direct, from the browser to the model and back. The finished system ran in Docker on a Hetzner VPS, behind Nginx with a Let’s Encrypt certificate, so the extension could call it from an ordinary browser session.</p>
    </Section>

    <Section id="models" title="The models">
      <Rows items={[
        ["DistilBERT", "The default classifier, loaded from the fine-tuned model folder."],
        ["RoBERTa", "A second transformer for sequence classification and comparison."],
        ["OpenAI", "A fine-tuned model behind the same phishing or safe contract."],
        ["Claude", "A prompted classifier for evaluation and fallback testing."],
        ["Ollama", "A local route that runs llama3 or another installed model."],
      ]} />
    </Section>
  </ProjectPage></ReducedMotion>;
}
