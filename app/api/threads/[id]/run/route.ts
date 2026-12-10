import { runAgentOnThread } from "@/lib/agent/run";

/** POST /api/threads/:id/run — run the agent pipeline on one thread. */
export async function POST(
  _request: Request,
  // In the App Router, route params are a Promise and must be awaited.
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const result = await runAgentOnThread(id);
    return Response.json({
      ok: true,
      draftId: result.draftId,
      category: result.classification.category,
      urgency: result.classification.urgency,
      confidence: result.confidence,
      needsHuman: result.gate.needsHuman,
      needsHumanReason: result.gate.reason,
      citations: result.draft.citedChunkIds,
      coverage: result.retrieval.coverage,
      provider: result.provider,
      latencyMs: result.latencyMs,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ ok: false, error: message }, { status: 400 });
  }
}
