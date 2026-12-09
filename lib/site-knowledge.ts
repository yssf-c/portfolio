import { after } from "next/server";
import { getAllPosts } from "./blog-data";
import { getPostContent } from "./blog-content";
import { noteIdentity, parseFieldNote } from "./field-notes";
import { buildKnowledge, citationSources, type FieldNoteInput, type SiteKnowledge } from "./guide-knowledge";
import { pageBlocks, type PageBlock } from "./page-text";
import { degrees, roles } from "./profile-data";
import { projects } from "./project-data";
import { SITE_URL } from "./seo";

/**
 * Server-only. Loads the site guide's knowledge once per server instance from
 * what the site displays: the data and markdown the pages render, plus the
 * rendered About section and project case studies.
 */

// Short: the first question after a cold start waits for these pages. Longer
// in development, where each page compiles on its first request.
const PAGE_TIMEOUT_MS = process.env.NODE_ENV === "development" ? 20_000 : 8_000;
// A page that couldn't be read is retried this much later, not on every question.
const RETRY_MS = 60_000;

let notes: Promise<FieldNoteInput[]> | undefined;

function loadNotes() {
  notes ??= Promise.all(
    getAllPosts().map(async (post) => {
      // getPostContent falls back to a placeholder rather than throwing; a
      // placeholder isn't worth indexing.
      const content = await getPostContent(post);
      const missing = content === `# ${post.title}\n\nContent not available.`;
      return { post, identity: noteIdentity(post), parsed: missing ? null : parseFieldNote(content) };
    }),
  ).catch((error) => {
    notes = undefined;
    throw error;
  });
  return notes;
}

/**
 * Where to read the rendered pages: in local development a local server reads
 * itself; everywhere else (including production) always reads the public site,
 * so a forged Host header can't trigger loopback SSRF or choose the source.
 */
export function pagesOrigin(requestUrl: string) {
  if (process.env.NODE_ENV !== "development") {
    return SITE_URL;
  }
  try {
    const { hostname, origin } = new URL(requestUrl);
    return hostname === "localhost" || hostname === "127.0.0.1" ? origin : SITE_URL;
  } catch {
    return SITE_URL;
  }
}

async function readPages(origin: string) {
  const paths = ["/", ...projects.map((project) => `/projects/${project.id}`)];
  const pages = new Map<string, PageBlock[]>();
  const missing: string[] = [];
  await Promise.all(
    paths.map(async (path) => {
      try {
        const response = await fetch(new URL(path, origin), {
          cache: "no-store",
          signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        pages.set(path, pageBlocks(await response.text()));
      } catch (error) {
        console.error(`Site guide: couldn't read ${new URL(path, origin)}`, error);
        missing.push(path);
      }
    }),
  );
  return { pages, missing };
}

interface LoadedKnowledge {
  origin: string;
  at: number;
  knowledge: SiteKnowledge;
  missing: string[];
}

let loaded: LoadedKnowledge | undefined;
let inflight: { origin: string; promise: Promise<LoadedKnowledge> } | undefined;

function load(origin: string) {
  if (inflight?.origin === origin) return inflight.promise;
  const current: NonNullable<typeof inflight> = {
    origin,
    promise: Promise.all([loadNotes(), readPages(origin)])
      .then(([loadedNotes, { pages, missing }]) => {
        const entry = {
          origin,
          at: Date.now(),
          knowledge: buildKnowledge({ roles, degrees, projects, notes: loadedNotes, pages }),
          missing,
        };
        // A retry that still misses pages only replaces what we had if it
        // isn't worse; either way the next retry waits another RETRY_MS.
        if (!loaded || loaded.origin !== origin || entry.missing.length <= loaded.missing.length) {
          loaded = entry;
        } else {
          loaded = { ...loaded, at: entry.at };
        }
        return loaded;
      })
      .catch((error) => {
        if (loaded?.origin === origin) loaded = { ...loaded, at: Date.now() };
        throw error;
      })
      .finally(() => {
        if (inflight === current) inflight = undefined;
      }),
  };
  inflight = current;
  return current.promise;
}

/**
 * Concurrent first questions share one load. Once loaded, answers never wait
 * on the network again: pages that couldn't be read are retried in the
 * background at most every RETRY_MS while the partial knowledge is served.
 */
export async function getSiteKnowledge(origin: string) {
  if (loaded?.origin === origin) {
    if (loaded.missing.length > 0 && Date.now() - loaded.at > RETRY_MS) {
      // Several questions may schedule this; only the first still needs it.
      const reload = async () => {
        if (loaded?.origin === origin && (loaded.missing.length === 0 || Date.now() - loaded.at <= RETRY_MS)) return;
        await load(origin).catch((error) => console.error("Site guide: reload failed", error));
      };
      try {
        // Keeps a serverless instance alive until the retry finishes.
        after(reload);
      } catch {
        void reload(); // outside a request (tests)
      }
    }
    return loaded.knowledge;
  }
  return (await load(origin)).knowledge;
}

/** The client's citation manifest. Built from data alone, so it's ready at build time. */
export async function getCitationSources() {
  return citationSources(buildKnowledge({ roles, degrees, projects, notes: await loadNotes() }));
}
