import { runAgentOnNewThreads } from "@/lib/agent/run";

/** POST /api/agent/run-new — run the agent on every thread still at "new". */
export async function POST() {
  try {
    const summary = await runAgentOnNewThreads();
    return Response.json({ ok: true, ...summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ ok: false, error: message }, { status: 400 });
  }
}
