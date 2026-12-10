/**
 * The "Run evals" button's work: run every committed case through the real
 * pipeline against the real knowledge base, grade it with the shared grader,
 * and store one eval_runs header plus one eval_results row per case.
 *
 * Deliberately the same runPipeline() the inbox uses, not a copy. An eval that
 * exercises a parallel code path measures the copy, not the product.
 */
import { getDb } from "@/db";
import { evalCases, evalRuns, evalResults } from "@/db/schema";
import { loadKbChunks } from "@/lib/agent/run";
import { runPipeline } from "@/lib/agent/pipeline";
import { getLlm } from "@/lib/llm";
import { newId } from "@/lib/ids";
import { detailText, gradeCase } from "@/lib/evals/grade";

export type EvalRunSummary = {
  runId: string;
  provider: string;
  totalCases: number;
  classificationPassed: number;
  groundingPassed: number;
  escalationPassed: number;
  durationMs: number;
};

export async function runEvals(): Promise<EvalRunSummary> {
  const db = getDb();

  const cases = await db.select().from(evalCases).orderBy(evalCases.slug);
  if (cases.length === 0) {
    throw new Error(
      "There are no eval cases in the database. Run `npm run db:seed` to load the committed set.",
    );
  }

  const chunks = await loadKbChunks(db);
  if (chunks.length === 0) {
    throw new Error(
      "The knowledge base is empty, so every case would escalate for lack of coverage. Run `npm run db:seed` or add a document on the Knowledge page first.",
    );
  }

  const chunkTextById = new Map(chunks.map((chunk) => [chunk.id, chunk.content]));
  const llm = await getLlm();
  const startedAt = Date.now();

  let classificationPassed = 0;
  let groundingPassed = 0;
  let escalationPassed = 0;

  const resultRows: (typeof evalResults.$inferInsert)[] = [];

  // Sequential, not Promise.all: under a real provider this would otherwise
  // fire N concurrent requests and hit a rate limit, and the stored durationMs
  // would stop meaning anything comparable between runs.
  for (const testCase of cases) {
    const result = await runPipeline({
      llm,
      customerName: "Test Customer",
      // An eval case is a bare message with no subject, so the message doubles
      // as the subject — exactly what the new-message form does with one.
      subject: testCase.message,
      message: testCase.message,
      chunks,
    });

    const graded = gradeCase(
      {
        slug: testCase.slug,
        message: testCase.message,
        expectedCategory: testCase.expectedCategory,
        expectedUrgency: testCase.expectedUrgency,
        expectsNeedsHuman: testCase.expectsNeedsHuman,
        mustCiteKeywords: testCase.mustCiteKeywords,
      },
      result,
      chunkTextById,
    );

    if (graded.classification.pass) classificationPassed++;
    if (graded.grounding.pass) groundingPassed++;
    if (graded.escalation.pass) escalationPassed++;

    resultRows.push({
      id: newId("evr"),
      runId: "", // filled in below, once the run id exists
      caseId: testCase.id,
      predictedCategory: result.classification.category,
      predictedUrgency: result.classification.urgency,
      predictedNeedsHuman: result.gate.needsHuman,
      citedChunkIds: result.draft.citedChunkIds,
      classificationPass: graded.classification.pass,
      groundingPass: graded.grounding.pass,
      escalationPass: graded.escalation.pass,
      detail: detailText(graded),
      draftBody: result.draft.reply,
      coverage: result.retrieval.coverage,
      confidence: result.confidence,
      missingKeywords: graded.missingKeywords,
      gateReason: result.gate.reason,
    });
  }

  const durationMs = Date.now() - startedAt;
  const runId = newId("run");

  // The header is inserted first because eval_results.run_id references it.
  // The Neon HTTP driver has no interactive transactions, so if the second
  // insert failed there would be a run header with no cases — which the page
  // renders honestly as "0 of N cases recorded" rather than hiding.
  await db.insert(evalRuns).values({
    id: runId,
    provider: llm.name,
    totalCases: cases.length,
    classificationPassed,
    groundingPassed,
    escalationPassed,
    durationMs,
  });

  await db
    .insert(evalResults)
    .values(resultRows.map((row) => ({ ...row, runId })));

  return {
    runId,
    provider: llm.name,
    totalCases: cases.length,
    classificationPassed,
    groundingPassed,
    escalationPassed,
    durationMs,
  };
}
