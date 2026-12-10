import { approveDraft } from "@/lib/review";

/**
 * POST /api/drafts/:id/approve
 * Body: { body?: string } — the human's edited text, if they changed anything.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    // An empty body is normal here (approve-as-written), so a parse failure
    // is not an error.
    const payload = await request.json().catch(() => ({}));
    const editedBody =
      typeof payload?.body === "string" ? payload.body : undefined;

    const outcome = await approveDraft(id, editedBody);
    return Response.json({ ok: true, ...outcome });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ ok: false, error: message }, { status: 400 });
  }
}
