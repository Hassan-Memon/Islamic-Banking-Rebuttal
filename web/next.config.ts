import type { NextConfig } from "next";

/**
 * Static export: `npm run build` writes plain HTML to out/, which Cloudflare Pages serves for free.
 * Readers never reach the Django backend; only the build does (see docs/PLAN.md, Hosting).
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    // This folder is the app, even when another package-lock.json sits in the repo root.
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
