import { config } from "dotenv";

/**
 * Loads .env.local then .env for code that runs OUTSIDE Next.js
 * (drizzle-kit, scripts/migrate.ts, scripts/seed.ts). Next.js loads these
 * files itself, so app code must never call this.
 */
export function loadEnv(): void {
  config({ path: ".env.local", quiet: true });
  config({ path: ".env", quiet: true });
}
