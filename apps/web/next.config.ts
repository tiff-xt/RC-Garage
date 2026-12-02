import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source, so Next compiles them.
  transpilePackages: ["@rc-garage/core", "@rc-garage/db", "@rc-garage/ui"],
};

export default nextConfig;
