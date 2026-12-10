import { rejectDraft } from "@/lib/review";

/**
 * POST /api/drafts/:id/reject
 * Body: { note?: string } — why the reviewer rejected it.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const payload = await request.json().catch(() => ({}));
    const note = typeof payload?.note === "string" ? payload.note : undefined;

    const outcome = await rejectDraft(id, note);
    return Response.json({ ok: true, ...outcome });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ ok: false, error: message }, { status: 400 });
  }
}
