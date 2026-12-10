import { defineConfig } from "drizzle-kit";
import { loadEnv } from "./lib/env";

// drizzle-kit runs outside Next.js, so it does not get .env.local for free.
loadEnv();

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
  // verbose: print the diff drizzle-kit computed; strict: ask before destructive ops.
  strict: true,
  verbose: true,
});
