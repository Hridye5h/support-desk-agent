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
 */
import type { Classification, DraftResult } from "../llm";

/**
 * Exported so the README and the evals page can quote the real numbers instead
 * of describing them. Tuned against the committed eval set, not guessed.
 */
export const GATE_THRESHOLDS = {
  /** Below this share of the question's words found in the KB, we don't know. */
  minCoverage: 0.3,
  /** Below this, the classifier itself is unsure what kind of request this is. */
  minClassificationConfidence: 0.55,
  /** Below this, the draft is not actually grounded in anything. */
  minDraftConfidence: 0.45,
} as const;

/**
 * Requests a human must handle regardless of how confident the agent is.
 * These are policy, not capability: even a perfect draft about a refund is a
 * decision about the company's money, which an agent does not get to make.
 */
const RISKY_INTENTS: { keywords: string[]; reason: string }[] = [
  {
    keywords: [
      "refund", "money back", "chargeback", "charge back", "reimburse",
      "dispute the charge", "my bank", "store credit",
    ],
    reason:
      "The customer is asking for money back. Refunds are a human decision, so the agent never sends these.",
  },
  {
    keywords: [
      "attorney", "lawyer", "solicitor", "legal action", "legal notice",
      "formal notice", "lawsuit", "sue you", "small claims", "litigation",
    ],
    reason:
      "The message uses legal language. Anything that could become a legal matter goes to a human unreviewed by the agent.",
  },
];

export type GateDecision = {
  needsHuman: boolean;
  /** Null only when nothing tripped. */
  reason: string | null;
};

export function applyGate(args: {
  subject: string;
  message: string;
  classification: Classification;
  draft: DraftResult;
  coverage: number;
}): GateDecision {
  const text = `${args.subject}\n${args.message}`.toLowerCase();

  for (const intent of RISKY_INTENTS) {
    if (intent.keywords.some((keyword) => text.includes(keyword))) {
      return { needsHuman: true, reason: intent.reason };
    }
  }

  if (args.coverage < GATE_THRESHOLDS.minCoverage) {
    return {
      needsHuman: true,
      reason: `Only ${Math.round(args.coverage * 100)}% of this question's terms appear in the knowledge base, so it is probably not covered. The agent will not guess at policy it cannot find.`,
    };
  }

  if (
    args.classification.confidence < GATE_THRESHOLDS.minClassificationConfidence
  ) {
    return {
      needsHuman: true,
      reason: `The classifier is only ${Math.round(args.classification.confidence * 100)}% confident about what kind of request this is.`,
    };
  }

  if (args.draft.confidence < GATE_THRESHOLDS.minDraftConfidence) {
    return {
      needsHuman: true,
      reason: `The draft is only ${Math.round(args.draft.confidence * 100)}% grounded — the retrieved excerpts do not really answer the question.`,
    };
  }

  return { needsHuman: false, reason: null };
}
