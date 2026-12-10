/**
 * Shared types for the classification vocabulary.
 *
 * Derived from the Postgres enums rather than re-declared, so the TypeScript
 * union and the database constraint can never drift apart.
 */
import {
  categoryEnum,
  urgencyEnum,
  sentimentEnum,
  threadStatusEnum,
  draftStatusEnum,
} from "@/db/schema";

export type Category = (typeof categoryEnum.enumValues)[number];
export type Urgency = (typeof urgencyEnum.enumValues)[number];
export type Sentiment = (typeof sentimentEnum.enumValues)[number];
export type ThreadStatus = (typeof threadStatusEnum.enumValues)[number];
export type DraftStatus = (typeof draftStatusEnum.enumValues)[number];

export const CATEGORIES = categoryEnum.enumValues;
export const URGENCIES = urgencyEnum.enumValues;
export const SENTIMENTS = sentimentEnum.enumValues;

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
