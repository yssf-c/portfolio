import path from "node:path";
import type { NextConfig } from "next";

// Media folders under public/. Their filenames aren't content-hashed, so they
// cache for a day and revalidate in the background rather than being immutable.
// public/data and the two game apps are left on the default revalidation.
const STATIC_MEDIA_DIRS = [
  "textures",
  "travel",
  "education",
  "ternpost",
  "gallery-glow",
  "glui",
  "blog",
  "NLP-phishing",
  "mugshot",
  "biketrack",
  "querno",
  "ramelli",
];

const nextConfig: NextConfig = {
  // Pin the workspace root: a stray lockfile in the home directory otherwise
  // makes Next.js guess the wrong root
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.wgsl": {
        loaders: ["@vgpu/wgsl/loader-webpack"],
        as: "*.js",
      },
    },
  },
  // AVIF first (smaller, quick to decode), WebP for browsers without it.
  images: {
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  // The site guide reads the field notes at request time
  outputFileTracingIncludes: {
    "/api/ask": ["./blogs/*.md"],
  },
  async redirects() {
    return [
      { source: "/projects/atlasllm", destination: "/projects/ramelli", permanent: true },
      { source: "/projects/clui", destination: "/projects/glui", permanent: true },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/travels",
        destination: "/travels/index.html",
      },
      {
        source: "/rabat",
        destination: "/rabat/index.html",
      },
    ];
  },
  // Baseline hardening for every response. No script CSP yet: the shaders,
  // PostHog and Vercel Analytics would each need allowances worked out first.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // PostHog's heatmap and toolbar views frame the site.
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self' https://*.posthog.com",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
          },
        ],
      },
      ...STATIC_MEDIA_DIRS.map((dir) => ({
        source: `/${dir}/:path*`,
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      })),
    ];
  },
};

export default nextConfig;
