import { createThreadAndRunAgent, newThreadSchema } from "@/lib/inbox";

/**
 * POST /api/threads — create a customer thread and immediately run the agent.
 * This is what the "new message" form posts to, so a live demo is one submit.
 */
export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const parsed = newThreadSchema.safeParse(payload);

    if (!parsed.success) {
      // First message only: the form shows one error at a time.
      const first = parsed.error.issues[0];
      return Response.json(
        { ok: false, error: first?.message ?? "Invalid input." },
        { status: 400 },
      );
    }

    const result = await createThreadAndRunAgent(parsed.data);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ ok: false, error: message }, { status: 400 });
  }
}
