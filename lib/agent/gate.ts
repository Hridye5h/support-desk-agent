/**
 * Step 4 of the pipeline: the confidence gate.
 *
 * This is the safety story of the whole app. The agent is allowed to draft; it
 * is not allowed to decide that its draft is good enough. Four independent
 * reasons send a thread to a human, and each one produces a sentence the
 * reviewer can read — not a bare score.
 *
 * Independent checks rather than one blended score on purpose: a single
 * weighted number lets a confident classifier hide the fact that retrieval
 * found nothing, and it cannot tell a reviewer *why* it was escalated.
 *
 * The thresholds and the risk rules are data, and live in lib/config.ts.
 * This file is only the logic that applies them.
 */
import { GATE_THRESHOLDS, RISK_RULES } from "../config";
import type { Classification, DraftResult } from "../llm";

export type GateDecision = {
  needsHuman: boolean;
  /** Null only when nothing tripped. */
  reason: string | null;
  /**
   * Which check fired, for the metrics and evals pages. "provider" is set by
   * the pipeline rather than by this file: it means the model itself failed.
   */
  trippedBy:
    | "risk"
    | "coverage"
    | "classification"
    | "grounding"
    | "provider"
    | null;
};

export function applyGate(args: {
  subject: string;
  message: string;
  classification: Classification;
  draft: DraftResult;
  coverage: number;
  /**
   * Overrides the configured thresholds for a single call. Only
   * scripts/threshold-sweep.ts passes this, to measure how tightly the eval
   * set actually pins each threshold. The app always uses the configured values.
   */
  thresholds?: Partial<typeof GATE_THRESHOLDS>;
}): GateDecision {
  const thresholds = { ...GATE_THRESHOLDS, ...args.thresholds };
  const text = `${args.subject}\n${args.message}`.toLowerCase();

  for (const rule of RISK_RULES) {
    if (rule.keywords.some((keyword) => text.includes(keyword))) {
      return { needsHuman: true, reason: rule.reason, trippedBy: "risk" };
    }
  }

  if (args.coverage < thresholds.minCoverage) {
    return {
      needsHuman: true,
      reason: `Only ${Math.round(args.coverage * 100)}% of this question's terms appear in the knowledge base, so it is probably not covered. The agent will not guess at policy it cannot find.`,
      trippedBy: "coverage",
    };
  }

  if (
    args.classification.confidence < thresholds.minClassificationConfidence
  ) {
    return {
      needsHuman: true,
      reason: `The classifier is only ${Math.round(args.classification.confidence * 100)}% confident about what kind of request this is.`,
      trippedBy: "classification",
    };
  }

  if (args.draft.confidence < thresholds.minDraftConfidence) {
    return {
      needsHuman: true,
      reason: `The draft is only ${Math.round(args.draft.confidence * 100)}% grounded — the retrieved excerpts do not really answer the question.`,
      trippedBy: "grounding",
    };
  }

  return { needsHuman: false, reason: null, trippedBy: null };
}
