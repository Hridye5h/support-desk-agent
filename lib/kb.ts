/**
 * Adding a knowledge-base document through the UI.
 *
 * Uses the exact same `chunkDocument` the seed script uses, so a document
 * pasted into the Knowledge page is indistinguishable from a seeded one and is
 * retrievable by the agent on the very next run.
 */
import { z } from "zod";
import { getDb } from "@/db";
import { kbChunks, kbDocuments } from "@/db/schema";
import { chunkDocument } from "@/lib/chunk";
import { newId } from "@/lib/ids";

export const newKbDocumentSchema = z.object({
  title: z.string().trim().min(1, "A title is required."),
  content: z
    .string()
    .trim()
    .min(40, "Paste at least a paragraph — under 40 characters is not worth chunking."),
});

export type NewKbDocumentInput = z.infer<typeof newKbDocumentSchema>;

export type KbIngestResult = {
  documentId: string;
  title: string;
  chunkCount: number;
  /** Characters stored, so the page can report something concrete. */
  charCount: number;
};

export async function addKbDocument(
  input: NewKbDocumentInput,
): Promise<KbIngestResult> {
  const db = getDb();
  const documentId = newId("doc");

  const chunks = chunkDocument(input.content);
  if (chunks.length === 0) {
    throw new Error("That text produced no chunks — is it only whitespace?");
  }

  await db.insert(kbDocuments).values({
    id: documentId,
    title: input.title,
    // "paste" distinguishes UI-added documents from seeded ones in the table.
    source: "paste",
    content: input.content,
  });

  await db.insert(kbChunks).values(
    chunks.map((content, chunkIndex) => ({
      id: newId("chk"),
      documentId,
      chunkIndex,
      content,
    })),
  );

  return {
    documentId,
    title: input.title,
    chunkCount: chunks.length,
    charCount: input.content.length,
  };
}
