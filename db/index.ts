/**
 * The database client.
 *
 * Uses Drizzle's neon-http driver: every query is a single HTTPS request.
 * Vercel's serverless functions cannot keep a TCP connection pool alive
 * between invocations, so an HTTP driver is the right fit — nothing to pool,
 * nothing to leak. The tradeoff is no interactive transactions (only batches).
 */
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type Db = ReturnType<typeof createDb>;

function createDb(url: string) {
  return drizzle(neon(url), { schema });
}

// Cached so repeated calls in one serverless invocation reuse the same client.
let cached: { url: string; db: Db } | null = null;

/**
 * Returns the DB client, or throws a readable error if DATABASE_URL is missing.
 * Callers in pages catch this and render a setup notice — the app never falls
 * back to hardcoded rows, because fake data shown as real is worse than an error.
 */
export function getDb(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and paste your Neon connection string.",
    );
  }
  if (!cached || cached.url !== url) {
    cached = { url, db: createDb(url) };
  }
  return cached.db;
}
