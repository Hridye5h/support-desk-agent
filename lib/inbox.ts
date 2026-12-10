/**
 * Creating a customer thread from the "new message" form.
 *
 * Separate from lib/agent/run.ts because creating the thread and running the
 * agent on it are two things that can fail independently: if the agent errors,
 * the customer's message must still be in the inbox.
 */
import { z } from "zod";
import { getDb } from "@/db";
import { messages, threads } from "@/db/schema";
import { newId } from "@/lib/ids";
import { runAgentOnThread } from "@/lib/agent/run";

/** Validated at the edge so a bad form post never reaches Postgres. */
export const newThreadSchema = z.object({
  customerName: z.string().trim().min(1, "A customer name is required."),
  customerEmail: z
    .string()
    .trim()
    .min(3)
    .refine((value) => value.includes("@"), "That does not look like an email address."),
  subject: z.string().trim().min(1, "A subject is required."),
  body: z.string().trim().min(1, "The message cannot be empty."),
});

export type NewThreadInput = z.infer<typeof newThreadSchema>;

export type CreateThreadResult = {
  threadId: string;
  /** False when the thread was saved but the agent run failed. */
  agentRan: boolean;
  agentError: string | null;
};

export async function createThreadAndRunAgent(
  input: NewThreadInput,
): Promise<CreateThreadResult> {
  const db = getDb();
  const threadId = newId("thr");
  const now = new Date();

  await db.insert(threads).values({
    id: threadId,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    subject: input.subject,
    status: "new",
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(messages).values({
    id: newId("msg"),
    threadId,
    role: "customer",
    body: input.body,
    createdAt: now,
  });

  // The thread exists and is safe at this point. If the agent fails, the
  // message is still in the inbox at status "new" and can be re-run.
  try {
    await runAgentOnThread(threadId);
    return { threadId, agentRan: true, agentError: null };
  } catch (error) {
    return {
      threadId,
      agentRan: false,
      agentError: error instanceof Error ? error.message : String(error),
    };
  }
}
