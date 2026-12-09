import path from "node:path";
import type { NextConfig } from "next";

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
    ];
  },
};

export default nextConfig;
