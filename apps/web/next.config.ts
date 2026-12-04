import type { NextConfig } from "next";

/*
 * Headers sent with every page. They tell browsers to refuse a few classes
 * of attack outright:
 * - the site cannot be shown inside a frame on someone else's page, which
 *   is how "clickjacking" tricks people into pressing buttons
 * - files are treated as the type the server says, never guessed
 * - other sites learn only this site's address from a link, not the page,
 *   which matters for private share links
 * - the camera, microphone, location and payment features stay off
 * - browsers are told to use HTTPS only
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Do not announce the framework.
  poweredByHeader: false,
  // Workspace packages ship TypeScript source, so Next compiles them.
  transpilePackages: ["@rc-fleets/core", "@rc-fleets/db", "@rc-fleets/ui"],
  headers: () =>
    Promise.resolve([{ source: "/:path*", headers: securityHeaders }]),
};

export default nextConfig;
