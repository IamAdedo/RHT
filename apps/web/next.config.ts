import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source, so Next must transpile them.
  transpilePackages: ["@riva/db"],
  serverExternalPackages: ["@neondatabase/serverless"],
};

export default nextConfig;
