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

const normalise = (text: string) => text.replace(/\s+/g, " ").toLowerCase();

async function main() {
  const chunks = inMemoryChunks();
  const byId = new Map(chunks.map((chunk) => [chunk.id, chunk]));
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

    const categoryOk =
      result.classification.category === testCase.expectedCategory;
    const urgencyOk = result.classification.urgency === testCase.expectedUrgency;
    const classificationOk = categoryOk && urgencyOk;

    const escalationOk = result.gate.needsHuman === testCase.expectsNeedsHuman;

    // Grounding: every required keyword must appear in the combined text of
    // the chunks the draft cited, whitespace normalised.
    const citedText = normalise(
      result.draft.citedChunkIds
        .map((id) => byId.get(id)?.content ?? "")
        .join(" "),
    );
    const missing = testCase.mustCiteKeywords.filter(
      (keyword) => !citedText.includes(normalise(keyword)),
    );
    const groundingOk = missing.length === 0;

    if (classificationOk) classification++;
    if (groundingOk) grounding++;
    if (escalationOk) escalation++;

    const verdict = classificationOk && groundingOk && escalationOk ? "PASS" : "FAIL";
    console.log(`${verdict}  ${testCase.slug}`);
    console.log(
      `      category=${result.classification.category}${categoryOk ? "" : ` (expected ${testCase.expectedCategory})`}` +
        `  urgency=${result.classification.urgency}${urgencyOk ? "" : ` (expected ${testCase.expectedUrgency})`}`,
    );
    console.log(
      `      coverage=${result.retrieval.coverage.toFixed(2)}  confidence=${result.confidence}` +
        `  needsHuman=${result.gate.needsHuman}${escalationOk ? "" : ` (expected ${testCase.expectsNeedsHuman})`}` +
        `  citations=${result.draft.citedChunkIds.length}`,
    );
    if (missing.length > 0) {
      console.log(`      missing keywords: ${JSON.stringify(missing)}`);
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
