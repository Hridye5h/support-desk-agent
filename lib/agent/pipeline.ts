/**
 * The agent pipeline: classify -> retrieve -> draft -> gate.
 *
 * Pure with respect to the database: it takes the message and the knowledge-base
 * chunks as arguments and returns a result. All Postgres reads and writes live
 * in lib/agent/run.ts. That split is what lets the evals runner (Phase 6) score
 * the exact same code path the Inbox uses, against in-memory fixtures.
 */
import {
  LlmError,
  type Classification,
  type DraftResult,
  type LlmProvider,
  type ProviderName,
} from "../llm";
import type { Category } from "../config";
import { applyGate, type GateDecision } from "./gate";
import { retrieve, type KbChunk, type RetrievalResult } from "./retrieve";

export type PipelineResult = {
  classification: Classification;
  retrieval: RetrievalResult;
  draft: DraftResult;
  gate: GateDecision;
  /** The single number stored on the draft row; see the comment below. */
  confidence: number;
  provider: ProviderName;
  latencyMs: number;
  /** Set when the provider failed and the thread was escalated instead. */
  failure: string | null;
};

/** What the classifier returns when the provider itself failed. */
function unknownClassification(reason: string): Classification {
  return {
    category: "other" as Category,
    urgency: "high",
    sentiment: "neutral",
    confidence: 0,
    reasoning: reason,
  };
}

export async function runPipeline(args: {
  llm: LlmProvider;
  customerName: string;
  subject: string;
  message: string;
  chunks: KbChunk[];
}): Promise<PipelineResult> {
  const startedAt = Date.now();

  // Retrieval does not need the model, so it runs regardless of whether the
  // provider is healthy — a reviewer still gets the relevant excerpts.
  const retrieval = retrieve(`${args.subject}\n${args.message}`, args.chunks);

  let classification: Classification;
  let draft: DraftResult;
  let failure: string | null = null;

  try {
    classification = await args.llm.classify({
      subject: args.subject,
      message: args.message,
    });

    draft = await args.llm.draft({
      customerName: args.customerName,
      subject: args.subject,
      message: args.message,
      category: classification.category,
      chunks: retrieval.chunks,
    });
  } catch (error) {
    // A provider that refuses, times out or returns junk is not a crash: it is
    // precisely the situation a human should handle. Escalate, don't throw.
    failure =
      error instanceof LlmError
        ? `${error.kind}: ${error.message}`
        : error instanceof Error
          ? error.message
          : String(error);

    classification = unknownClassification(failure);
    draft = {
      reply:
        "The agent could not produce a draft for this message. The retrieved help-centre excerpts are attached for whoever picks this up.",
      citedChunkIds: retrieval.chunks.map((chunk) => chunk.id),
      confidence: 0,
    };
  }

  const gate =
    failure !== null
      ? {
          needsHuman: true,
          reason: `The agent failed on this message, so it was escalated. Details: ${failure}`,
          trippedBy: "provider" as const,
        }
      : applyGate({
          subject: args.subject,
          message: args.message,
          classification,
          draft,
          coverage: retrieval.coverage,
        });

  // The stored confidence is the mean of the two model-reported scores: how
  // sure it was about the labels, and how well grounded the reply is.
  // Retrieval coverage is deliberately NOT folded in here — the gate already
  // checks it on its own, and counting it twice would make the number
  // unreadable.
  const confidence = Number(
    ((classification.confidence + draft.confidence) / 2).toFixed(3),
  );

  return {
    classification,
    retrieval,
    draft,
    gate,
    confidence,
    provider: args.llm.name,
    latencyMs: Date.now() - startedAt,
    failure,
  };
}
