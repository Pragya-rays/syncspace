import path from "node:path";
import type { NextConfig } from "next";

// Where the Express API runs. Only the Next.js SERVER talks to it directly.
// Read at BUILD time: the rewrite below is baked into the build output.
const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  // The E2E tests build a second copy that talks to their own API (apps/e2e). A separate
  // folder keeps it from overwriting this one.
  distDir: process.env.NEXT_DIST_DIR || ".next",

  // The Docker image (apps/web/Dockerfile) sets NEXT_OUTPUT=standalone: the build then
  // copies just the files the server needs into .next/standalone, with a small server.js,
  // so the image doesn't carry all of node_modules. Local builds stay as they were.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Packages are installed at the repo root (npm workspaces), so trace files from there.
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),

  // Don't send the "X-Powered-By: Next.js" header (same idea as the API).
  poweredByHeader: false,

  // Hide the floating "N" dev badge: it covers the sidebar's user menu. Build and
  // runtime errors still appear as a full-screen overlay in development.
  devIndicators: false,

  // Next.js 16 writes an AGENTS.md (notes for AI coding tools) on every `next dev`.
  // This repo doesn't keep agent instruction files, so turn that off
  // (agentRules here, agentUpgrade under experimental).
  agentRules: false,

  // The browser only ever talks to THIS app (localhost:3000). Requests to /api/*
  // are forwarded by Next.js to Express. To the browser, the API and the pages
  // are the same site, so auth cookies just work: no CORS, no third-party cookies.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },

  experimental: {
    // Phosphor exports ~9,000 icons from one file. This makes Next.js bundle
    // only the icons we actually import.
    optimizePackageImports: ["@phosphor-icons/react"],
    agentUpgrade: false,
  },
};

export default nextConfig;
