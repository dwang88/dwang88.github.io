import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // GitHub Pages only serves static files, so build to `out/` instead of a server.
  // Cache Components and Partial Prefetching are not supported with static exports.
  output: "export",
  // Set by the Pages workflow: "" at the domain root, "/<repo>" if the repo is renamed.
  basePath: process.env.PAGES_BASE_PATH,
  // There is no image optimization server on a static host.
  images: { unoptimized: true },
};

export default nextConfig;
