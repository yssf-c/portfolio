import type React from "react";
export type ProjectDetail = {
  id: string;
  title: string;
  category: string;
  description: string[];
  image: string;
  imageLink?: string;
  hoverPreview?: {
    /** "float" shows the screenshot on its own, with no device frame (for cut-out app windows). */
    device: "mac" | "iphone" | "browser" | "tv" | "watch" | "float";
    src: string;
    darkSrc?: string;
    fit?: "cover" | "contain";
    objectPosition?: string;
    aspectRatio?: string;
  };
  technologies: string[];
  /** Section anchors on the case study page, in reading order. */
  chapters?: { id: string; label: string }[];
  timeline?: string;
  contributors?: string[];
  link?: string;
  /** Off the work list, sitemap and chat for now, but its page still opens from a direct link. */
  parked?: boolean;
  size?: "small" | "large";
  icon?: React.ReactNode;
};

/** Every project page, including parked ones. */
export const allProjects: ProjectDetail[] = [
  {
    id: "ramelli",
    title: "Ramelli",
    category: "AI Chat Platform",
    description: [
      "An AI chat workspace that puts 57 models from 13 companies behind one conversation, on the web and in a new native app for iPhone and iPad, now being prepared for the App Store.",
      "Built the iPhone and iPad app in Swift and UIKit with live Convex sync, native Markdown, math and diagram rendering, side-by-side model comparison, a blind arena and scheduled prompts. The launch build opens a conversation 39% faster than the version before it.",
      "Built the web platform as a Turborepo monorepo on Next.js, Convex, Cloudflare R2 and Redis, with a unified OpenRouter layer and over $3,000 in profit.",
      "Engineered a custom DAG-based workflow orchestration engine powering agentic research pipelines (deep research, pro search) with parallel task fan-out, typed event-driven state, retry/timeout policies, and Langfuse tracing per generation.",
      "Integrated Clerk for authentication and subscription billing, atomic Redis Lua scripts for thread-safe credit deduction, and a production observability stack spanning Sentry, PostHog, Axiom, and OpenTelemetry for error tracking, product analytics, and distributed tracing.",
    ],
    image: "/ramelli/social.jpg",
    imageLink: "/ramelli/web/home-light.webp",
    hoverPreview: {
      device: "iphone",
      src: "/ramelli/phone/home-light.webp",
      darkSrc: "/ramelli/phone/home-dark.webp",
      objectPosition: "center top",
    },
    technologies: [
      "Swift",
      "UIKit",
      "StoreKit",
      "Next.js",
      "TypeScript",
      "Convex",
      "Redis",
      "Turborepo",
      "OpenRouter",
      "Clerk",
      "Vercel AI SDK",
      "Langfuse",
      "Sentry",
      "PostHog",
      "OpenTelemetry",
      "Cloudflare R2",
    ],
    chapters: [
      { id: "overview", label: "The idea" },
      { id: "app", label: "On iPhone and iPad" },
      { id: "waiting", label: "While it works" },
      { id: "speed", label: "Speed" },
      { id: "workflow", label: "The research engine" },
      { id: "web", label: "On the web" },
      { id: "models", label: "The models" },
    ],
    timeline: "2026",
    contributors: ["Youssef Chouay"],
    link: "https://ramelli.chat/chat",
    size: "large",
  },
  {
    id: "querno",
    title: "Querno",
    category: "Local LaTeX Editor for Mac",
    description: [
      "A local LaTeX editor with a live PDF preview. Projects, PDFs, and version history stay on your own disk, with no account and no analytics.",
      "Built a React and CodeMirror editor beside a PDF.js preview with two-way SyncTeX navigation, served by a loopback-only Node service that typesets with a bundled, SHA-256-verified copy of Tectonic.",
      "Every save is committed to a private Git repository per project, and a native Swift shell wraps the editor in its own Mac window with menus, file pickers, and export dialogs.",
    ],
    image: "/querno/editor-light.webp",
    hoverPreview: {
      device: "mac",
      src: "/querno/editor-light.webp",
      darkSrc: "/querno/editor-dark.webp",
      objectPosition: "center top",
    },
    technologies: [
      "React",
      "TypeScript",
      "CodeMirror",
      "PDF.js",
      "Node.js",
      "Express",
      "Tectonic",
      "isomorphic-git",
      "Swift",
      "WebKit",
    ],
    chapters: [
      { id: "typesetting", label: "On the page" },
      { id: "library", label: "The library" },
      { id: "engineering", label: "How it’s built" },
    ],
    timeline: "Oct 2026",
    contributors: ["Youssef Chouay"],
    link: "https://querno.vercel.app",
    size: "large",
  },
  {
    id: "gallery-glow",
    title: "Gallery Glow",
    category: "Apple TV Art Gallery",
    description: [
      "A private gallery for Apple TV: classic paintings, a different one free every day, and five ambient scenes. In version 1.1 the paintings come alive, with moving water, weather, and light that follows the real sun.",
      "Wrote the Live paintings in Metal, where one shader and a motion map for each painting move the sky, water and wind, change the hour, and bring rain or snow, without breaking the brushwork.",
      "Built in SwiftUI for tvOS with remote-friendly focus navigation, a Top Shelf extension on the Apple TV home screen, and a one-time Lifetime unlock through StoreKit.",
    ],
    image: "/gallery-glow/social.jpg",
    hoverPreview: {
      device: "tv",
      src: "/gallery-glow/home.webp",
      fit: "contain",
      aspectRatio: "16 / 9",
    },
    technologies: ["Swift", "SwiftUI", "Metal", "tvOS", "StoreKit", "TVServices"],
    chapters: [
      { id: "live", label: "How a painting moves" },
      { id: "collection", label: "Inside the app" },
      { id: "craft", label: "Behind the frame" },
    ],
    timeline: "2026",
    contributors: ["Youssef Chouay"],
    link: "https://yssf-c.github.io/Gallery-Glow/",
    size: "large",
  },
  {
    id: "mugshot",
    title: "Mugshot",
    category: "Coffee Journal in Print",
    description: [
      "A coffee journal that prints every drink. Photograph a cup and it is cut out, named, and pressed in two inks onto a sheet for the month. Version 3.0 for iPhone, iPad and Android is on its way to the stores.",
      "Wrote the two-plate halftone press in C and shared it between the live camera, prints, posters and share cards, with on-device drink recognition and cutouts from Apple’s Vision and ML Kit.",
      "Rebuilt the app in Flutter with its own visual language and no Material or Cupertino parts, keeping everything on the device with no account, plus WidgetKit widgets and optional Apple Health sync.",
    ],
    image: "/mugshot/social.jpg",
    imageLink: "/mugshot/app/sheet.webp",
    hoverPreview: {
      device: "iphone",
      src: "/mugshot/app/sheet.webp",
      darkSrc: "/mugshot/app/sheet-dark.webp",
      objectPosition: "center top",
    },
    technologies: [
      "Flutter",
      "Dart",
      "C",
      "Swift",
      "Kotlin",
      "TinyCLIP",
      "Vision",
      "ML Kit",
      "WidgetKit",
      "HealthKit",
    ],
    chapters: [
      { id: "ritual", label: "How it works" },
      { id: "sheet", label: "A month on one sheet" },
      { id: "screens", label: "In the app" },
      { id: "craft", label: "How it’s built" },
    ],
    timeline: "Jun 2026",
    contributors: ["Youssef Chouay"],
    link: "https://mugshot-coffee.vercel.app/",
    size: "large",
  },
  {
    id: "biketrack",
    title: "BikeTrack",
    category: "Apple Watch Training App",
    description: [
      "An Apple Watch app that brings your equipment’s power and cadence together with live heart rate, training zones, and workout summaries.",
      "Connected compatible bikes and treadmills over Core Bluetooth, with a separate RideCore Swift package for Bluetooth packet parsing and workout analytics.",
      "Built a native SwiftUI interface with editable heart-rate and power zones, and HealthKit workout recording for Apple Health and Fitness. Free and open source, with no account or subscription.",
    ],
    image: "/biketrack/social.jpg",
    hoverPreview: { device: "watch", src: "/biketrack/heart.webp", fit: "contain" },
    technologies: ["Swift", "SwiftUI", "watchOS", "Core Bluetooth", "HealthKit", "Swift Package Manager"],
    chapters: [
      { id: "experience", label: "On the watch" },
      { id: "engineering", label: "How it’s built" },
    ],
    timeline: "2026",
    contributors: ["Youssef Chouay"],
    link: "https://yssf-c.github.io/BikeTrack/",
    size: "small",
  },
  {
    id: "ternpost",
    title: "Ternpost",
    category: "Keyboard-First Mail App",
    description: [
      "A keyboard-first mail app for Mac that brings Gmail, Microsoft 365, Outlook.com and IMAP accounts into one inbox and gives every action a key.",
      "Built a Rust core on Tauri 2 that keeps mail, full-text search and a durable action queue in SQLite, syncs in the background, and talks to Gmail, Microsoft Graph and IMAP/SMTP through a single provider trait.",
      "Archive, trash and send apply on the device first and wait a few seconds before reaching the provider, so Undo can recall them. Mail renders in a sanitized, isolated frame, and sign-ins stay in the system keychain.",
    ],
    image: "/ternpost/app/inbox-paper-light.webp",
    hoverPreview: {
      device: "mac",
      src: "/ternpost/app/inbox-paper-light.webp",
      darkSrc: "/ternpost/app/inbox-paper-dark.webp",
      objectPosition: "left top",
    },
    technologies: [
      "Rust",
      "Tauri",
      "React",
      "TypeScript",
      "SQLite",
      "Tokio",
      "Gmail API",
      "Microsoft Graph",
      "IMAP",
      "SMTP",
    ],
    chapters: [
      { id: "keyboard", label: "On the keyboard" },
      { id: "screens", label: "Inside the app" },
      { id: "engineering", label: "How it’s built" },
    ],
    timeline: "Nov 2026",
    contributors: ["Youssef Chouay"],
    link: "https://ternpost.vercel.app",
    size: "large",
  },
  {
    id: "glui",
    title: "GLUI",
    category: "macOS Agent Workspace",
    description: [
      "Evolved Clui into GLUI, a floating macOS workspace for Claude Code, Codex, and OpenCode, with a new burgundy identity, native Liquid Glass, and a compact interface for conversations, tools, and approvals.",
      "Integrated the Electron and React pill with T3 Code’s Orchestrator V2 runtime through isolated preload and private IPC, bringing durable conversations, agent handoffs, branching, queued prompts, and restart recovery into the overlay.",
      "Extended the Clui CC foundation with local voice transcription, attachments, a shared skills directory, and native CLI continuation using existing agent authentication. Current releases support Apple Silicon, with Clui v0.1.17 preserved for Intel Macs.",
    ],
    image: "/glui/social.png",
    hoverPreview: {
      device: "float",
      src: "/glui/pill-light.webp",
      darkSrc: "/glui/pill-dark.webp",
      aspectRatio: "880 / 686",
    },
    technologies: [
      "Electron",
      "React",
      "TypeScript",
      "Zustand",
      "Orchestrator V2",
      "SQLite",
      "AppKit",
      "Liquid Glass",
      "Claude Code",
      "Codex",
      "OpenCode",
      "Local Voice Transcription",
    ],
    chapters: [
      { id: "idea", label: "Why it exists" },
      { id: "experience", label: "Using it" },
      { id: "architecture", label: "How it works" },
      { id: "get-started", label: "Install" },
    ],
    timeline: "Aug 2026",
    contributors: ["Youssef Chouay"],
    link: "https://github.com/yssf-c/glui",
    size: "large",
  },
  // {
  //   id: "chess-llm-benchmark",
  //   title: "Chess LLM Benchmark",
  //   category: "AI/ML Research Project",
  //   description: [
  //     "Engineered a sophisticated chess LLM evaluation framework using Python and asyncio that rigorously benchmarks large language models against Stockfish at calibrated ELO ratings, providing unprecedented insights into AI chess capabilities and strategic reasoning.",
  //     "Implemented an advanced prompt engineering system with persistent game-state memory that enables LLMs to maintain full contextual awareness throughout matches, reducing illegal move rates by 40% and dramatically improving strategic decision-making quality.",
  //     "Architected a high-performance, provider-agnostic system supporting OpenAI GPT, Anthropic Claude, and Google Gemini models with robust error handling, real-time performance metrics, and comprehensive PGN analysis for competitive intelligence and model comparison.",
  //   ],
  //   image: "/chessllm.png",
  //   imageLink: "/chessllm-github.png",
  //   technologies: [
  //     "Python",
  //     "asyncio",
  //     "Stockfish",
  //     "OpenAI API",
  //     "Anthropic API",
  //     "Google AI API",
  //     "PGN Analysis",
  //     "Prompt Engineering",
  //     "ELO Rating System",
  //   ],
  //   timeline: "Recent",
  //   contributors: ["Youssef Chouay"],
  //   link: "https://github.com/yourusername/chessLLM",
  //   size: "large",
  // },
  // {
  //   id: "ledgerglass",
  //   title: "LedgerGlass, Privacy-First macOS Finance App",
  //   category: "Personal Project",
  //   description: [
  //     "Built a Mac-native, privacy-first personal finance app with SwiftUI and SwiftData; imports bank CSVs and keeps all data fully on-device.",
  //     "Implemented on-device categorization using Apple’s NaturalLanguage embeddings with a light rules layer for accurate, offline labeling.",
  //     "Designed a color-coded Subscriptions Calendar and analytics dashboards (cash-flow, category breakdowns) with fast, keyboard-first ergonomics.",
  //   ],
  //   image: "/glassUI.png",
  //   imageLink: "/ledgerUI-github.png",
  //   technologies: [
  //     "Swift",
  //     "SwiftUI",
  //     "SwiftData",
  //     "NaturalLanguage",
  //     "Charts",
  //     "macOS",
  //   ],
  //   timeline: "Jul 2025 - Present",
  //   contributors: ["Youssef Chouay"],
  //   link: "https://github.com/yssf-c/ledgerUI",
  //   size: "small",
  // },
  {
    id: "nlp-phishing-detection",
    title: "NLP Phishing Detection",
    category: "Bell Canada Research Project",
    description: [
      "Built a phishing-email detector with fine-tuned DistilBERT and RoBERTa classifiers, plus OpenAI, Claude, and Ollama inference adapters behind one model-selection interface.",
      "Shipped a Flask API that preloads the models at startup, exposes GET /detect_phishing, and was containerized with Docker for deployment on a Hetzner VPS behind Nginx and Let's Encrypt SSL.",
      "Connected the backend to a Manifest V3 Chrome extension that reads the open Gmail message, sends the cleaned email body to the detector, and injects a Safe or Caution badge directly into the inbox UI.",
    ],
    image: "/NLP-phishing/capstone-light.png",
    imageLink: "/NLP-phishing/capstone-phishing-light.png",
    hoverPreview: {
      device: "browser",
      src: "/NLP-phishing/capstone-light.png",
      darkSrc: "/NLP-phishing/capstone-dark.png",
      fit: "contain",
      objectPosition: "center top",
      aspectRatio: "16 / 9",
    },
    technologies: [
      "Python",
      "Transformers",
      "PyTorch",
      "RoBERTa",
      "DistilBERT",
      "NLP",
      "OpenAI",
      "Anthropic",
      "Ollama",
      "Flask",
      "Docker",
      "Nginx",
      "Chrome Extension API"
    ],
    chapters: [
      { id: "overview", label: "In the inbox" },
      { id: "scanner", label: "Try a message" },
      { id: "pipeline", label: "The system" },
      { id: "models", label: "The models" },
    ],
    timeline: "Jan 2024 - Dec 2024",
    contributors: ["Youssef Chouay", "Group 30 Capstone Team"],
    link: "https://github.com/capstone-2024-T91/Image-Processing-and-NLP-for-Brand-Protection",
    parked: true,
    size: "large",
  },
];

/** The projects the site lists. */
export const projects = allProjects.filter((project) => !project.parked);

export function getProjectById(id: string): ProjectDetail | undefined {
  return allProjects.find((project) => project.id === id);
}
