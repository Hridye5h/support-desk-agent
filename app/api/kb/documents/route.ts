import { addKbDocument, newKbDocumentSchema } from "@/lib/kb";

/** POST /api/kb/documents — chunk and store a pasted knowledge-base document. */
export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const parsed = newKbDocumentSchema.safeParse(payload);

    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return Response.json(
        { ok: false, error: first?.message ?? "Invalid input." },
        { status: 400 },
      );
    }

    const result = await addKbDocument(parsed.data);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ ok: false, error: message }, { status: 400 });
  }
}
