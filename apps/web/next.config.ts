import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep next dev's watched output separate from production builds. A build
  // should not replace the chunks used by a running local dev server.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next-build",
  poweredByHeader: false,
  typedRoutes: true,
  transpilePackages: ["@wayfound/shared"],
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
