/**
 * The grader. One implementation, used by BOTH the "Run evals" button and
 * `npm run evals:local`, so the number on the page and the number in the
 * terminal can never disagree. Two graders would eventually drift, and then
 * neither score would mean anything.
 *
 * Deliberately not a model-graded eval. Every axis here is an exact rule a
 * person can check by hand, which is why a failure is debuggable. The cost of
 * that choice is written on the evals page, not hidden: a reply that is correct
 * but worded differently still fails the keyword check.
 */
import type { PipelineResult } from "@/lib/agent/pipeline";
import type { Category, Urgency } from "@/lib/config";

export type EvalCaseInput = {
  slug: string;
  message: string;
  expectedCategory: Category;
  expectedUrgency: Urgency;
  expectsNeedsHuman: boolean;
  mustCiteKeywords: string[];
};

export type AxisVerdict = {
  pass: boolean;
  /** Why the grader scored it this way, in a sentence. Always set. */
  why: string;
};

export type GradedCase = {
  classification: AxisVerdict;
  grounding: AxisVerdict;
  escalation: AxisVerdict;
  /** Keywords required but absent from the cited text. Empty on a pass. */
  missingKeywords: string[];
  /** All three axes. */
  allPassed: boolean;
};

/** Whitespace is normalised before matching because the KB wraps mid-sentence. */
const normalise = (text: string) => text.replace(/\s+/g, " ").toLowerCase();

export function gradeCase(
  testCase: EvalCaseInput,
  result: PipelineResult,
  chunkTextById: Map<string, string>,
): GradedCase {
  /* ------------------------------------------------------- classification */
  const categoryOk = result.classification.category === testCase.expectedCategory;
  const urgencyOk = result.classification.urgency === testCase.expectedUrgency;
  const classificationPass = categoryOk && urgencyOk;

  const classificationWhy = classificationPass
    ? `Category and urgency both matched: ${testCase.expectedCategory} / ${testCase.expectedUrgency}.`
    : [
        !categoryOk
          ? `Category wrong: expected ${testCase.expectedCategory}, got ${result.classification.category}.`
          : `Category correct (${testCase.expectedCategory}).`,
        !urgencyOk
          ? `Urgency wrong: expected ${testCase.expectedUrgency}, got ${result.classification.urgency}.`
          : `Urgency correct (${testCase.expectedUrgency}).`,
      ].join(" ");

  /* ------------------------------------------------------------ grounding */
  // Checked against the COMBINED text of every cited chunk, not chunk by
  // chunk, because two required facts can legitimately live in two different
  // chunks. The cost: a case can pass while one of its citations is useless.
  const citedText = normalise(
    result.draft.citedChunkIds
      .map((id) => chunkTextById.get(id) ?? "")
      .join(" "),
  );
  const missingKeywords = testCase.mustCiteKeywords.filter(
    (keyword) => !citedText.includes(normalise(keyword)),
  );
  const groundingPass = missingKeywords.length === 0;

  const groundingWhy = groundingPass
    ? testCase.mustCiteKeywords.length === 0
      ? "No keywords required for this case, so grounding passes by default."
      : `All required facts appear in the cited text: ${testCase.mustCiteKeywords
          .map((k) => `"${k}"`)
          .join(", ")}. Cited ${result.draft.citedChunkIds.length} chunk(s).`
    : `Cited ${result.draft.citedChunkIds.length} chunk(s), but ${missingKeywords
        .map((k) => `"${k}"`)
        .join(", ")} ${missingKeywords.length === 1 ? "is" : "are"} absent from the cited text.`;

  /* ----------------------------------------------------------- escalation */
  const escalationPass = result.gate.needsHuman === testCase.expectsNeedsHuman;

  let escalationWhy: string;
  if (escalationPass) {
    escalationWhy = testCase.expectsNeedsHuman
      ? `Correctly held for a human. Gate tripped by: ${result.gate.trippedBy ?? "unknown"}.`
      : "Correctly left as an auto-draft: no risk rule fired and every threshold was met.";
  } else {
    escalationWhy = testCase.expectsNeedsHuman
      ? `Should have been held for a human and was not. Coverage ${result.retrieval.coverage.toFixed(2)}, confidence ${result.confidence.toFixed(2)} — both above their thresholds, and no risk rule matched.`
      : `Held for a human when it should not have been. Gate tripped by ${result.gate.trippedBy ?? "unknown"}: ${result.gate.reason ?? "no reason recorded"}`;
  }

  return {
    classification: { pass: classificationPass, why: classificationWhy },
    grounding: { pass: groundingPass, why: groundingWhy },
    escalation: { pass: escalationPass, why: escalationWhy },
    missingKeywords,
    allPassed: classificationPass && groundingPass && escalationPass,
  };
}

/** The three axis sentences joined, for the eval_results.detail column. */
export function detailText(graded: GradedCase): string {
  return [
    `classification — ${graded.classification.why}`,
    `grounding — ${graded.grounding.why}`,
    `escalation — ${graded.escalation.why}`,
  ].join("\n");
}
