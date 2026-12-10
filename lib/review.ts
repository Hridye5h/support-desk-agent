/**
 * Human review: the only place a draft becomes a sent reply.
 *
 * Approving writes a real `messages` row and moves the thread to "answered";
 * rejecting records the rejection and hands the thread back to a human. Neither
 * path ever edits the agent's original draft text — `drafts.body` stays exactly
 * what the agent proposed, and what the human actually sent goes in
 * `drafts.finalBody`. That split is what makes the record honest: you can always
 * see how far the human had to move the agent's words.
 */
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { drafts, messages, threads } from "@/db/schema";
import { newId } from "@/lib/ids";

export type ReviewOutcome = {
  draftId: string;
  threadId: string;
  draftStatus: "approved" | "edited" | "rejected";
  /** The id of the messages row written, when a reply was actually sent. */
  messageId: string | null;
};

/**
 * Approve a pending draft, optionally with the human's edited text.
 *
 * If `editedBody` differs from what the agent wrote, the draft is recorded as
 * "edited" and the stored message is attributed to a human, not the agent.
 * Attribution matters: the metrics page counts agent-sent replies.
 */
export async function approveDraft(
  draftId: string,
  editedBody?: string,
): Promise<ReviewOutcome> {
  const db = getDb();

  const [draft] = await db
    .select()
    .from(drafts)
    .where(eq(drafts.id, draftId))
    .limit(1);

  if (!draft) throw new Error(`No draft with id ${draftId}.`);
  if (draft.status !== "pending") {
    throw new Error(
      `This draft was already ${draft.status}. Re-run the agent to produce a new one.`,
    );
  }

  const trimmed = editedBody?.trim();
  const wasEdited = trimmed !== undefined && trimmed.length > 0 && trimmed !== draft.body.trim();
  const finalBody = wasEdited ? trimmed : draft.body;

  if (finalBody.trim().length === 0) {
    throw new Error("Cannot send an empty reply.");
  }

  const messageId = newId("msg");
  const now = new Date();

  await db.insert(messages).values({
    id: messageId,
    threadId: draft.threadId,
    role: wasEdited ? "human" : "agent",
    body: finalBody,
    createdAt: now,
  });

  await db
    .update(drafts)
    .set({
      status: wasEdited ? "edited" : "approved",
      finalBody,
      resolutionNote: wasEdited
        ? "A human edited the agent's wording before sending."
        : null,
      resolvedAt: now,
    })
    .where(eq(drafts.id, draftId));

  await db
    .update(threads)
    .set({ status: "answered", answeredAt: now, updatedAt: now })
    .where(eq(threads.id, draft.threadId));

  return {
    draftId,
    threadId: draft.threadId,
    draftStatus: wasEdited ? "edited" : "approved",
    messageId,
  };
}

/**
 * Reject a pending draft. Nothing is sent, so no `messages` row is written —
 * the thread goes to "needs_human" for a person to answer by hand.
 */
export async function rejectDraft(
  draftId: string,
  note?: string,
): Promise<ReviewOutcome> {
  const db = getDb();

  const [draft] = await db
    .select()
    .from(drafts)
    .where(eq(drafts.id, draftId))
    .limit(1);

  if (!draft) throw new Error(`No draft with id ${draftId}.`);
  if (draft.status !== "pending") {
    throw new Error(`This draft was already ${draft.status}.`);
  }

  const now = new Date();
  const trimmed = note?.trim();

  await db
    .update(drafts)
    .set({
      status: "rejected",
      resolutionNote:
        trimmed && trimmed.length > 0
          ? trimmed
          : "Rejected by a human reviewer; no reason given.",
      resolvedAt: now,
    })
    .where(eq(drafts.id, draftId));

  await db
    .update(threads)
    .set({ status: "needs_human", updatedAt: now })
    .where(eq(threads.id, draft.threadId));

  return {
    draftId,
    threadId: draft.threadId,
    draftStatus: "rejected",
    messageId: null,
  };
}
