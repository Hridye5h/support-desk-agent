/**
 * Runs the committed eval set against the pipeline with NO database and NO API
 * key: the knowledge base is chunked in memory from seed/brewhaus-kb.ts and the
 * provider is MOCK. Run with `npm run evals:local`.
 *
 * This exists so anyone can verify the scores in the README in one command,
 * before setting up Neon or Vercel. The Evals page (Phase 6) runs the same
 * pipeline but against the database and stores each run for comparison.
 */
import { loadEnv } from "../lib/env";
loadEnv();

import { runPipeline } from "../lib/agent/pipeline";
import type { KbChunk } from "../lib/agent/retrieve";
import { chunkDocument } from "../lib/chunk";
import { getLlm } from "../lib/llm";
import { gradeCase } from "../lib/evals/grade";
import { brewhausKb } from "../seed/brewhaus-kb";
import { evalCaseSeed } from "../seed/eval-cases";

/** Same chunking the seed script uses, so the scores match the deployed app. */
function inMemoryChunks(): KbChunk[] {
  const chunks: KbChunk[] = [];
  brewhausKb.forEach((doc, docIndex) => {
    chunkDocument(doc.content).forEach((content, chunkIndex) => {
      chunks.push({
        id: `chk_local_${docIndex}_${chunkIndex}`,
        documentTitle: doc.title,
        chunkIndex,
        content,
      });
    });
  });
  return chunks;
}

async function main() {
  const chunks = inMemoryChunks();
  // The grader needs chunk text by id, to check what the draft actually cited.
  const chunkTextById = new Map(chunks.map((chunk) => [chunk.id, chunk.content]));
  const llm = await getLlm();

  let classification = 0;
  let grounding = 0;
  let escalation = 0;

  for (const testCase of evalCaseSeed) {
    const result = await runPipeline({
      llm,
      customerName: "Test Customer",
      // Eval cases are a bare message with no subject line, so the message
      // doubles as the subject — the same thing the "new message" form does.
      subject: testCase.message,
      message: testCase.message,
      chunks,
    });

    // Graded by lib/evals/grade.ts — the SAME grader the "Run evals" button
    // uses. Two graders would drift, and then neither score would mean anything.
    const graded = gradeCase(testCase, result, chunkTextById);

    if (graded.classification.pass) classification++;
    if (graded.grounding.pass) grounding++;
    if (graded.escalation.pass) escalation++;

    console.log(`${graded.allPassed ? "PASS" : "FAIL"}  ${testCase.slug}`);
    console.log(
      `      coverage=${result.retrieval.coverage.toFixed(2)}  confidence=${result.confidence.toFixed(2)}` +
        `  citations=${result.draft.citedChunkIds.length}`,
    );
    // On a failure, print the grader's own reason for each axis that failed.
    for (const [axis, verdict] of [
      ["classification", graded.classification],
      ["grounding", graded.grounding],
      ["escalation", graded.escalation],
    ] as const) {
      if (!verdict.pass) console.log(`      ${axis}: ${verdict.why}`);
    }

  }

  const total = evalCaseSeed.length;
  console.log(
    `\nprovider ${llm.name}  |  classification ${classification}/${total}` +
      `  grounding ${grounding}/${total}  escalation ${escalation}/${total}`,
  );

  // Non-zero exit on any failure, so this is usable as a CI check later.
  const allPassed =
    classification === total && grounding === total && escalation === total;
  if (!allPassed) process.exit(1);
}

main().catch((error) => {
  console.error("Eval run failed:", error);
  process.exit(1);
});
