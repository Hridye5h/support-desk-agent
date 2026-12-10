/**
 * The database side of the agent: load a thread and the knowledge base, run the
 * pure pipeline, write the draft, update the thread.
 *
 * Kept separate from lib/agent/pipeline.ts so that the pipeline can be scored
 * against fixtures without a Postgres connection, and so the only place that
 * writes agent output is this one file.
 */
import { and, desc, eq } from "drizzle-orm";
import { getDb, type Db } from "@/db";
import { drafts, kbChunks, kbDocuments, messages, threads } from "@/db/schema";
import { getLlm } from "@/lib/llm";
import { newId } from "@/lib/ids";
import { runPipeline, type PipelineResult } from "./pipeline";
import type { KbChunk } from "./retrieve";

/**
 * The whole knowledge base, with each chunk's document title joined on.
 * Loading all of it is fine at this scale (tens of chunks) and keeps retrieval
 * a pure function; a bigger corpus would push the BM25 into Postgres instead.
 */
export async function loadKbChunks(db: Db): Promise<KbChunk[]> {
  return db
    .select({
      id: kbChunks.id,
      documentTitle: kbDocuments.title,
      chunkIndex: kbChunks.chunkIndex,
      content: kbChunks.content,
    })
    .from(kbChunks)
    .innerJoin(kbDocuments, eq(kbChunks.documentId, kbDocuments.id));
}

export type AgentRunSummary = PipelineResult & { threadId: string; draftId: string };

export async function runAgentOnThread(
  threadId: string,
): Promise<AgentRunSummary> {
  const db = getDb();

  const [thread] = await db
    .select()
    .from(threads)
    .where(eq(threads.id, threadId))
    .limit(1);

  if (!thread) throw new Error(`No thread with id ${threadId}.`);

  // Refuse rather than silently rewind a finished thread: re-running would
  // move it back to "drafted" while answeredAt stayed set, which would quietly
  // corrupt the handle-time metric.
  if (thread.status === "answered") {
    throw new Error(
      "This thread has already been answered. Re-running the agent on it would corrupt the handle-time metric.",
    );
  }

  const [customerMessage] = await db
    .select()
    .from(messages)
    .where(and(eq(messages.threadId, threadId), eq(messages.role, "customer")))
    .orderBy(desc(messages.createdAt))
    .limit(1);

  if (!customerMessage) {
    throw new Error(`Thread ${threadId} has no customer message to answer.`);
  }

  const chunks = await loadKbChunks(db);
  const llm = await getLlm();

  const result = await runPipeline({
    llm,
    customerName: thread.customerName,
    subject: thread.subject,
    message: customerMessage.body,
    chunks,
  });

  // A re-run inserts a NEW draft rather than overwriting the old one: the
  // history of what the agent proposed is part of the honest record, and the
  // UI simply shows the most recent draft.
  const draftId = newId("drf");
  await db.insert(drafts).values({
    id: draftId,
    threadId,
    messageId: customerMessage.id,
    body: result.draft.reply,
    confidence: result.confidence,
    needsHuman: result.gate.needsHuman,
    needsHumanReason: result.gate.reason,
    citations: result.draft.citedChunkIds,
    status: "pending",
    provider: result.provider,
    latencyMs: result.latencyMs,
  });

  await db
    .update(threads)
    .set({
      status: result.gate.needsHuman ? "needs_human" : "drafted",
      category: result.classification.category,
      urgency: result.classification.urgency,
      sentiment: result.classification.sentiment,
      updatedAt: new Date(),
    })
    .where(eq(threads.id, threadId));

  return { ...result, threadId, draftId };
}

/** Runs the agent on every thread still sitting at status "new". */
export async function runAgentOnNewThreads(): Promise<{
  ran: number;
  drafted: number;
  escalated: number;
  failed: { threadId: string; error: string }[];
}> {
  const db = getDb();
  const pending = await db
    .select({ id: threads.id })
    .from(threads)
    .where(eq(threads.status, "new"));

  let drafted = 0;
  let escalated = 0;
  const failed: { threadId: string; error: string }[] = [];

  // Sequential, not Promise.all: the Neon HTTP driver opens a request per
  // query, and firing fifteen pipelines at once just invites rate limits.
  for (const row of pending) {
    try {
      const result = await runAgentOnThread(row.id);
      if (result.gate.needsHuman) escalated++;
      else drafted++;
    } catch (error) {
      failed.push({
        threadId: row.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return { ran: pending.length, drafted, escalated, failed };
}
