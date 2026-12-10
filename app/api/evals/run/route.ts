import { runEvals } from "@/lib/evals/run";

/**
 * POST /api/evals/run — runs the committed eval set and stores the run.
 *
 * Takes no request body: the set is whatever is in eval_cases, so a run cannot
 * be influenced by the caller. That is what makes two runs comparable.
 */
export async function POST() {
  try {
    const summary = await runEvals();
    return Response.json({ ok: true, ...summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ ok: false, error: message }, { status: 400 });
  }
}
