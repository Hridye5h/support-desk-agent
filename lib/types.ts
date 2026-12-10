/**
 * Shared types for the classification vocabulary, derived from lib/vocab.ts so
 * the TypeScript unions and the Postgres enums cannot drift apart.
 */
import {
  CATEGORIES,
  URGENCIES,
  SENTIMENTS,
  THREAD_STATUSES,
  DRAFT_STATUSES,
} from "./vocab";

export type Category = (typeof CATEGORIES)[number];
export type Urgency = (typeof URGENCIES)[number];
export type Sentiment = (typeof SENTIMENTS)[number];
export type ThreadStatus = (typeof THREAD_STATUSES)[number];
export type DraftStatus = (typeof DRAFT_STATUSES)[number];

export { CATEGORIES, URGENCIES, SENTIMENTS, THREAD_STATUSES, DRAFT_STATUSES };

/** Human-readable labels for the category enum, used in the UI. */
export const CATEGORY_LABELS: Record<Category, string> = {
  shipping: "Shipping",
  returns: "Returns & refunds",
  billing: "Billing",
  subscription: "Subscription",
  product: "Product question",
  technical: "Equipment / technical",
  wholesale: "Wholesale",
  other: "Other",
};
