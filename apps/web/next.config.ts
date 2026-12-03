import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source, so Next compiles them.
  transpilePackages: ["@rc-fleets/core", "@rc-fleets/db", "@rc-fleets/ui"],
};

export default nextConfig;
