/**
 * Measures how tightly the committed eval set actually pins each gate
 * threshold. Run with `npm run evals:sweep`. No database, no API key.
 *
 * Why this exists: the evals page claims a perfect score. A perfect score with
 * 8 cases does not mean the thresholds in lib/config.ts are tuned — it means
 * they fall somewhere inside a band that this set cannot distinguish between.
 * This script finds that band by re-applying the real gate at every candidate
 * value from 0.00 to 1.00 and reporting the widest range that still scores
 * 8/8 on escalation. The number printed here is the number quoted on the
 * evals page, so the caveat there is measured rather than asserted.
 */
import { loadEnv } from "../lib/env";
loadEnv();

import { applyGate } from "../lib/agent/gate";
import { runPipeline } from "../lib/agent/pipeline";
import type { PipelineResult } from "../lib/agent/pipeline";
import type { KbChunk } from "../lib/agent/retrieve";
import { chunkDocument } from "../lib/chunk";
import { GATE_THRESHOLDS } from "../lib/config";
import { getLlm } from "../lib/llm";
import { brewhausKb } from "../seed/brewhaus-kb";
import { evalCaseSeed } from "../seed/eval-cases";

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

/** Candidate values 0.00, 0.01, ... 1.00. */
const CANDIDATES = Array.from({ length: 101 }, (_, i) => i / 100);

type Knob = keyof typeof GATE_THRESHOLDS;

/** Widest contiguous run of passing candidates, as [low, high]. */
function widestPassingBand(passing: boolean[]): [number, number] | null {
  let best: [number, number] | null = null;
  let start: number | null = null;
  for (let i = 0; i <= passing.length; i++) {
    if (i < passing.length && passing[i]) {
      if (start === null) start = i;
    } else if (start !== null) {
      const band: [number, number] = [CANDIDATES[start], CANDIDATES[i - 1]];
      if (best === null || band[1] - band[0] > best[1] - best[0]) best = band;
      start = null;
    }
  }
  return best;
}

async function main() {
  const chunks = inMemoryChunks();
  const llm = await getLlm();

  // Run the pipeline ONCE per case. The gate is pure, so it can then be
  // re-applied with different thresholds against the same model output.
  const runs: { expectsNeedsHuman: boolean; message: string; result: PipelineResult }[] = [];
  for (const testCase of evalCaseSeed) {
    runs.push({
      expectsNeedsHuman: testCase.expectsNeedsHuman,
      message: testCase.message,
      result: await runPipeline({
        llm,
        customerName: "Test Customer",
        subject: testCase.message,
        message: testCase.message,
        chunks,
      }),
    });
  }

  console.log(`provider ${llm.name}  |  ${runs.length} cases\n`);

  for (const knob of Object.keys(GATE_THRESHOLDS) as Knob[]) {
    const passing = CANDIDATES.map((candidate) =>
      runs.every((run) => {
        const decision = applyGate({
          subject: run.message,
          message: run.message,
          classification: run.result.classification,
          draft: run.result.draft,
          coverage: run.result.retrieval.coverage,
          thresholds: { [knob]: candidate },
        });
        return decision.needsHuman === run.expectsNeedsHuman;
      }),
    );

    const band = widestPassingBand(passing);
    const configured = GATE_THRESHOLDS[knob];
    if (band === null) {
      console.log(`${knob}: no value scores 8/8 (configured ${configured})`);
      continue;
    }
    const inBand = configured >= band[0] && configured <= band[1];
    console.log(
      `${knob.padEnd(30)} configured ${configured.toFixed(2)}  ` +
        `8/8 for any value in [${band[0].toFixed(2)}, ${band[1].toFixed(2)}]  ` +
        `width ${(band[1] - band[0]).toFixed(2)}  ` +
        `${inBand ? "(configured value is inside the band)" : "(CONFIGURED VALUE IS OUTSIDE THE BAND)"}`,
    );
  }

  console.log(
    "\nRead this as: the eval set cannot tell any value inside a band apart, so a\n" +
      "threshold sitting in one is a defensible guess, not a tuned number.",
  );
}

main().catch((error) => {
  console.error("Sweep failed:", error);
  process.exit(1);
});
