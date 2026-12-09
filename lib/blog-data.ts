/**
 * Blog data module with sample posts and helpers.
 *
 * - Add your real posts here or wire this up to a CMS later.
 * - All utilities are pure and tree-shakeable.
 */

export type BlogPost = {
  slug: string; // unique identifier used in URLs
  title: string;
  date: string; // ISO-8601 date string
  updated?: string; // ISO-8601, when a post was substantially revised
  excerpt: string;
  contentFile: string; // path to markdown file (e.g. blogs/my-post.md)
  tags: string[];
  coverImage?: string; // path to public/ asset (e.g. /blog/cover.jpg)
  readingTimeMinutes: number;
  published: boolean;
  blurBehindText?: boolean;
};

const blogPostsData: BlogPost[] = [
  {
    slug: "stock-volatility",
    title:
      "Modeling Stock Market Volatility with Independent Economic Shocks: A Multivariate Stochastic Approach",
    date: "2025-11-30",
    excerpt:
      "A stochastic processes project on market returns, conditional volatility, and independent shocks.",
    contentFile: "blogs/stock_volatility_blog.md",
    tags: [
      "stochastic-processes",
      "GBM",
      "volatility",
      "Monte Carlo",
      "S&P500",
      "SDE",
      "Wiener-process",
      "conditional-distributions",
    ],
    coverImage: "/blog/figures/fig1_gbm_foundations.png",
    readingTimeMinutes: 11,
    published: true,
    blurBehindText: true,
  },
  {
    slug: "llm-evals-building-a-chess-benchmark",
    title: "LLM Evals: Building a Chess Benchmark",
    date: "2025-07-10",
    updated: "2026-09-30",
    excerpt:
      "Seven language models, a chess harness rebuilt three times, and everything it took to stop losing games to sentences without starting to guess.",
    contentFile: "blogs/chessLLM.md",
    tags: ["ai", "evals", "chess"],
    coverImage: "/chessllm.png",
    readingTimeMinutes: 15,
    published: true,
  },
];

/**
 * Internal: clone to prevent accidental mutations leaking.
 */
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

/**
 * Parse ISO date safely. Unparseable dates become epoch (to avoid NaN issues).
 */
function toDate(d: string): Date {
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? new Date(0) : dt;
}

/**
 * Return all published posts, sorted by newest first.
 */
export function getAllPosts(): BlogPost[] {
  const published = blogPostsData.filter((p) => p.published);
  return clone(
    published.sort(
      (a, b) => toDate(b.date).getTime() - toDate(a.date).getTime(),
    ),
  );
}

/**
 * Return the latest N published posts (default 3).
 */
export function getLatestPosts(limit = 3): BlogPost[] {
  return getAllPosts().slice(0, Math.max(0, limit));
}

/**
 * Find a post by slug. Returns undefined if not found or unpublished.
 */
export function getPostBySlug(slug: string): BlogPost | undefined {
  const found = blogPostsData.find((p) => p.slug === slug && p.published);
  return found ? clone(found) : undefined;
}

/**
 * Utility to format a post date for display (e.g., "Aug 1, 2025").
 * Locale defaults to 'en-US'.
 */
export function formatPostDate(date: string, locale = "en-US"): string {
  const dt = toDate(date);
  return dt.toLocaleDateString(locale, {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
