/**
 * The single source of truth for the agent's label vocabulary.
 *
 * These arrays feed three places that must never disagree:
 *   1. the Postgres enums in db/schema.ts (so the DB rejects a bad label)
 *   2. the zod schemas in lib/llm.ts   (so a model's reply is validated)
 *   3. the TypeScript unions in lib/types.ts (so the compiler agrees)
 *
 * `as const` is what makes them readonly tuples, which is the shape both
 * drizzle's pgEnum and zod's z.enum need in order to infer literal types.
 * This file imports nothing, which is what keeps db/ and lib/ free of a cycle.
 */
export const CATEGORIES = [
  "shipping",
  "returns",
  "billing",
  "subscription",
  "product",
  "technical",
  "wholesale",
  "other",
] as const;

export const URGENCIES = ["low", "normal", "high"] as const;

export const SENTIMENTS = ["positive", "neutral", "negative"] as const;

export const THREAD_STATUSES = [
  "new", // arrived, agent has not run yet
  "drafted", // agent produced a draft a human can approve
  "needs_human", // confidence gate tripped: a human must handle this
  "answered", // a reply was approved and stored
] as const;

export const DRAFT_STATUSES = [
  "pending",
  "approved",
  "edited",
  "rejected",
] as const;

export const MESSAGE_ROLES = ["customer", "agent", "human"] as const;
