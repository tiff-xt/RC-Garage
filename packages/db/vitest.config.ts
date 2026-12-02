import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Starting the in-process Postgres is slow on a busy CI machine.
    hookTimeout: 120_000,
    testTimeout: 60_000,
  },
});
