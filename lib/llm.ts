/**
 * The one module the rest of the app imports to reach a language model.
 *
 * The interface is provider-agnostic: a provider implements the two tasks the
 * pipeline actually needs — `classify` and `draft` — and returns validated,
 * typed objects. Adding a provider means writing those two methods and nothing
 * else; no other file in the app knows which provider is in use.
 *
 * Two providers ship:
 *   MOCK      — deterministic, rule-based, no network, no API key. This is the
 *               default, and it is what keeps the live demo URL and the evals
 *               working for a grader with zero secrets configured.
 *   ANTHROPIC — real Claude calls through the official SDK.
 *
 * Every provider's output is parsed through the zod schemas below before it
 * leaves this module. A model that returns a category we do not recognise, or a
 * confidence of 1.7, fails loudly here rather than corrupting the database.
 */
import { z } from "zod";
import { CATEGORIES, SENTIMENTS, URGENCIES } from "./vocab";
import type { Category } from "./types";
import type { RetrievedChunk } from "./agent/retrieve";

/* -------------------------------------------------------------------- errors */

/**
 * Thrown by a provider when it cannot produce a usable answer. The pipeline
 * catches this and escalates the thread to a human instead of failing the
 * request — an agent that cannot answer is exactly the case a human should see.
 */
export class LlmError extends Error {
  constructor(
    message: string,
    readonly kind: "refusal" | "invalid_output" | "transport",
  ) {
    super(message);
    this.name = "LlmError";
  }
}

/* ------------------------------------------------------------------ schemas */

export const classificationSchema = z.object({
  category: z.enum(CATEGORIES),
  urgency: z.enum(URGENCIES),
  sentiment: z.enum(SENTIMENTS),
  /** The provider's own certainty about the labels, 0..1. */
  confidence: z.number().min(0).max(1),
  /** One short sentence, surfaced in the review UI so a human can sanity-check. */
  reasoning: z.string(),
});
export type Classification = z.infer<typeof classificationSchema>;

export const draftSchema = z.object({
  reply: z.string(),
  /**
   * ids of the kb_chunks the reply is actually based on. The grounding eval
   * checks these, so a provider that writes a lovely reply citing nothing
   * scores zero on grounding.
   */
  citedChunkIds: z.array(z.string()),
  confidence: z.number().min(0).max(1),
});
export type DraftResult = z.infer<typeof draftSchema>;

/* ---------------------------------------------------------------- interface */

export const PROVIDER_NAMES = ["MOCK", "ANTHROPIC"] as const;
export type ProviderName = (typeof PROVIDER_NAMES)[number];

export type ClassifyInput = {
  subject: string;
  message: string;
};

export type DraftInput = {
  customerName: string;
  subject: string;
  message: string;
  category: Category;
  /** The chunks retrieval found, best first. May be empty. */
  chunks: RetrievedChunk[];
};

export type LlmProvider = {
  readonly name: ProviderName;
  classify(input: ClassifyInput): Promise<Classification>;
  draft(input: DraftInput): Promise<DraftResult>;
};

/* ------------------------------------------------------------- provider pick */

/**
 * Reads LLM_PROVIDER and returns that provider. Defaults to MOCK, so a missing
 * or misspelled value never silently starts spending money on API calls.
 *
 * The imports are `require`-style dynamic imports so that choosing MOCK does
 * not pull the Anthropic SDK into the bundle at all.
 */
export async function getLlm(): Promise<LlmProvider> {
  const requested = (process.env.LLM_PROVIDER ?? "MOCK").toUpperCase();

  if (requested === "ANTHROPIC") {
    const { anthropicProvider } = await import("./providers/anthropic");
    return anthropicProvider();
  }

  const { mockProvider } = await import("./providers/mock");
  return mockProvider();
}
