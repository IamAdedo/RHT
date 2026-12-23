import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source, so Next must transpile them.
  transpilePackages: ["@riva/db"],
  serverExternalPackages: ["@neondatabase/serverless"],
  // In this monorepo the app lives in apps/web but dependencies (pnpm store)
  // live at the workspace root. Tracing from the repo root keeps the
  // standalone output self-consistent for Netlify's Next.js runtime.
  outputFileTracingRoot: path.join(process.cwd(), "../.."),
};

export default nextConfig;
