import { defineConfig } from "drizzle-kit";

// DATABASE_URL is only needed for `drizzle-kit migrate` and `push`.
// `pnpm --filter @rc-garage/db generate` works without a database.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
