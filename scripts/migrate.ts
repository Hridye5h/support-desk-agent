/**
 * Applies the checked-in SQL migrations in ./drizzle to the database in
 * DATABASE_URL. Run with `npm run db:migrate`.
 *
 * Migrations are committed files, not generated at deploy time, so the schema
 * that runs in production is the schema that was reviewed in the repo.
 */
import { loadEnv } from "../lib/env";
loadEnv();

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Put it in .env.local first.");
  }

  const db = drizzle(neon(url));
  console.log("Applying migrations from ./drizzle ...");
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrations applied.");
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
