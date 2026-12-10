import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { drafts, kbChunks, kbDocuments, messages, threads } from "@/db/schema";
import CitationList, { type CitedChunk } from "@/components/CitationList";
import DbErrorNotice from "@/components/DbErrorNotice";
import DraftReview from "@/components/DraftReview";
import RunAgentButton from "@/components/RunAgentButton";
import StatusBadge, { Pill } from "@/components/StatusBadge";
import { CATEGORY_RULES } from "@/lib/config";
import { absoluteTime, duration } from "@/lib/format";

export const dynamic = "force-dynamic";

const ROLE_LABELS = {
  customer: "Customer",
  agent: "Sent by the agent",
  human: "Sent by a human",
} as const;

const ROLE_STYLES = {
  customer: "border-slate-200 bg-white",
  agent: "border-blue-200 bg-blue-50",
  human: "border-emerald-200 bg-emerald-50",
} as const;

/**
 * Wrapped in React's `cache` so that generateMetadata and the page body share
 * a single set of queries within one request instead of running them twice.
 */
const loadThread = cache(async (threadId: string) => {
  const db = getDb();

  const [thread] = await db
    .select()
    .from(threads)
    .where(eq(threads.id, threadId))
    .limit(1);

  if (!thread) return null;

  const threadMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.threadId, threadId))
    .orderBy(asc(messages.createdAt));

  const threadDrafts = await db
    .select()
    .from(drafts)
    .where(eq(drafts.threadId, threadId))
    .orderBy(desc(drafts.createdAt));

  const latestDraft = threadDrafts[0] ?? null;

  // The citation rows are looked up by id, on this request, from kb_chunks —
  // not re-derived from the document and not re-chunked. That is what makes the
  // citation inspectable rather than a claim.
  const citedIds = latestDraft?.citations ?? [];
  const citedRows: CitedChunk[] =
    citedIds.length > 0
      ? await db
          .select({
            id: kbChunks.id,
            documentTitle: kbDocuments.title,
            chunkIndex: kbChunks.chunkIndex,
            content: kbChunks.content,
          })
          .from(kbChunks)
          .innerJoin(kbDocuments, eq(kbChunks.documentId, kbDocuments.id))
          .where(inArray(kbChunks.id, citedIds))
      : [];

  return {
    thread,
    threadMessages,
    draftCount: threadDrafts.length,
    latestDraft,
    citedIds,
    citedChunks: new Map(citedRows.map((row) => [row.id, row])),
  };
});

/**
 * Gives the browser tab the thread's subject, and raises notFound() early.
 *
 * A note on what this does NOT fix, because I tried it for that reason: an
 * unknown thread id renders the correct "No such thread" page but the HTTP
 * status is 200, not 404. This page streams (verified: the response carries
 * Transfer-Encoding: chunked), so the status line is already on the wire before
 * any database lookup finishes. Moving the lookup here did not change it, and
 * neither did removing loading.tsx or force-dynamic — all three measured with
 * curl -D. A genuinely unmatched URL still returns a real 404. Recorded in
 * docs/ARCHITECTURE.md under known limits.
 *
 * A database failure must NOT be turned into a 404, so it is swallowed here and
 * left to the page body, which renders DbErrorNotice.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  let data: Awaited<ReturnType<typeof loadThread>> | undefined;
  try {
    data = await loadThread(id);
  } catch {
    return { title: "Thread — Support Desk Agent" };
  }

  if (data === null) notFound();
  return { title: `${data.thread.subject} — Support Desk Agent` };
}

export default async function ThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let data: Awaited<ReturnType<typeof loadThread>>;
  try {
    data = await loadThread(id);
  } catch (error) {
    return <DbErrorNotice error={error} />;
  }

  if (data === null) notFound();

  const { thread, threadMessages, draftCount, latestDraft, citedIds, citedChunks } =
    data;

  const awaitingReview =
    latestDraft !== null &&
    latestDraft.status === "pending" &&
    thread.status !== "answered";

  return (
    <div>
      <Link
        href="/inbox"
        className="text-xs text-slate-500 underline hover:text-slate-800"
      >
        ← Back to inbox
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {thread.subject}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {thread.customerName} &lt;{thread.customerEmail}&gt;
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Arrived {absoluteTime(thread.createdAt)}
            {thread.answeredAt && (
              <> · answered in {duration(thread.createdAt, thread.answeredAt)}</>
            )}
          </p>
        </div>
        {thread.status !== "answered" && (
          <RunAgentButton
            url={`/api/threads/${thread.id}/run`}
            label={latestDraft ? "Re-run agent" : "Run agent"}
            busyLabel="Running…"
            variant={latestDraft ? "secondary" : "primary"}
          />
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={thread.status} />
        {thread.category && <Pill>{CATEGORY_RULES[thread.category].label}</Pill>}
        {thread.urgency && <Pill>urgency: {thread.urgency}</Pill>}
        {thread.sentiment && <Pill>{thread.sentiment}</Pill>}
        {!thread.category && <Pill>not yet classified</Pill>}
      </div>

      {/* ---------------------------------------------------- message history */}
      <h2 className="mt-8 text-sm font-semibold text-slate-900">
        Conversation ({threadMessages.length})
      </h2>
      <ul className="mt-3 space-y-3">
        {threadMessages.map((message) => (
          <li
            key={message.id}
            className={`rounded-lg border p-4 ${ROLE_STYLES[message.role]}`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700">
                {ROLE_LABELS[message.role]}
              </span>
              <span>{absoluteTime(message.createdAt)}</span>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
              {message.body}
            </p>
          </li>
        ))}
      </ul>

      {/* ------------------------------------------------------- agent output */}
      <h2 className="mt-8 text-sm font-semibold text-slate-900">Agent output</h2>

      {latestDraft === null ? (
        <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-white p-5">
          <p className="text-sm font-medium text-slate-900">
            The agent has not run on this thread yet.
          </p>
          <p className="mt-2 text-sm text-slate-600">
            Use <strong className="font-semibold">Run agent</strong> above. It
            will classify the message, retrieve knowledge-base chunks, draft a
            reply with citations, and decide whether a human must take it.
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span>
                confidence{" "}
                <strong className="font-semibold text-slate-800">
                  {latestDraft.confidence.toFixed(2)}
                </strong>
              </span>
              <span>
                {citedIds.length} citation{citedIds.length === 1 ? "" : "s"}
              </span>
              <span>provider {latestDraft.provider}</span>
              {latestDraft.latencyMs !== null && (
                <span>{latestDraft.latencyMs}ms</span>
              )}
              <span>drafted {absoluteTime(latestDraft.createdAt)}</span>
              {draftCount > 1 && (
                <span>
                  {draftCount - 1} earlier draft{draftCount - 1 === 1 ? "" : "s"}{" "}
                  kept on this thread
                </span>
              )}
            </div>

            {latestDraft.needsHuman && latestDraft.needsHumanReason && (
              <p className="mt-3 rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong className="font-semibold">Held for a human:</strong>{" "}
                {latestDraft.needsHumanReason}
              </p>
            )}

            {latestDraft.status !== "pending" && (
              <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <strong className="font-semibold">
                  This draft was {latestDraft.status}
                </strong>
                {latestDraft.resolvedAt && (
                  <> on {absoluteTime(latestDraft.resolvedAt)}</>
                )}
                .
                {latestDraft.resolutionNote && (
                  <> {latestDraft.resolutionNote}</>
                )}
              </div>
            )}

            <h3 className="mt-4 text-xs font-medium text-slate-600">
              What the agent proposed
            </h3>
            <pre className="mt-1 whitespace-pre-wrap rounded border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800">
              {latestDraft.body}
            </pre>

            {latestDraft.finalBody &&
              latestDraft.finalBody.trim() !== latestDraft.body.trim() && (
                <>
                  <h3 className="mt-4 text-xs font-medium text-slate-600">
                    What the human actually sent
                  </h3>
                  <pre className="mt-1 whitespace-pre-wrap rounded border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-slate-800">
                    {latestDraft.finalBody}
                  </pre>
                </>
              )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Citations — the exact chunks this draft used
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Each one expands to the stored <code className="font-mono">kb_chunks</code>{" "}
              text, read from Postgres on this request. If the draft cited
              something that is no longer in the knowledge base, it says so.
            </p>
            <div className="mt-3">
              <CitationList citedIds={citedIds} chunks={citedChunks} />
            </div>
          </div>

          {awaitingReview && (
            <DraftReview draftId={latestDraft.id} agentBody={latestDraft.body} />
          )}
        </div>
      )}
    </div>
  );
}
