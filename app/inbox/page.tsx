import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { drafts, kbChunks, kbDocuments, messages, threads } from "@/db/schema";
import DbErrorNotice from "@/components/DbErrorNotice";
import DraftCard, { type DraftView } from "@/components/DraftCard";
import RunAgentButton from "@/components/RunAgentButton";
import { relativeTime, truncate } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/types";

// Every read here is live Postgres, so there is nothing to prerender at build
// time. Without this, `next build` would try to render the page without a
// database and fail the deploy.
export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<string, string> = {
  new: "bg-slate-100 text-slate-700",
  drafted: "bg-blue-100 text-blue-800",
  needs_human: "bg-amber-100 text-amber-900",
  answered: "bg-emerald-100 text-emerald-800",
};

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  drafted: "Draft ready",
  needs_human: "Needs human",
  answered: "Answered",
};

async function loadInbox() {
  const db = getDb();

  // Four plain queries and a few Maps instead of one query with window
  // functions. At fifteen threads and twenty chunks the difference is noise,
  // and "fetch rows, build a Map" is code I can read out loud.
  const threadRows = await db
    .select()
    .from(threads)
    .orderBy(desc(threads.createdAt));

  const messageRows = await db
    .select()
    .from(messages)
    .orderBy(asc(messages.createdAt));

  const draftRows = await db
    .select()
    .from(drafts)
    .orderBy(asc(drafts.createdAt));

  const chunkRows = await db
    .select({
      id: kbChunks.id,
      title: kbDocuments.title,
      chunkIndex: kbChunks.chunkIndex,
    })
    .from(kbChunks)
    .innerJoin(kbDocuments, eq(kbChunks.documentId, kbDocuments.id));

  const firstCustomerMessage = new Map<string, string>();
  for (const message of messageRows) {
    if (message.role === "customer" && !firstCustomerMessage.has(message.threadId)) {
      firstCustomerMessage.set(message.threadId, message.body);
    }
  }

  // Drafts are ordered oldest-first, so the last write for a thread wins —
  // that is the most recent draft, which is the one the reviewer should see.
  const latestDraft = new Map<string, DraftView>();
  for (const draft of draftRows) {
    latestDraft.set(draft.threadId, {
      id: draft.id,
      body: draft.body,
      confidence: draft.confidence,
      needsHuman: draft.needsHuman,
      needsHumanReason: draft.needsHumanReason,
      citations: draft.citations,
      provider: draft.provider,
      latencyMs: draft.latencyMs,
    });
  }

  const chunkLabels = new Map<string, string>(
    chunkRows.map((chunk) => [chunk.id, `${chunk.title} #${chunk.chunkIndex}`]),
  );

  const inbox = threadRows.map((thread) => ({
    ...thread,
    preview: firstCustomerMessage.get(thread.id) ?? "",
    draft: latestDraft.get(thread.id) ?? null,
  }));

  return { inbox, chunkLabels };
}

export default async function InboxPage() {
  let data: Awaited<ReturnType<typeof loadInbox>>;
  try {
    data = await loadInbox();
  } catch (error) {
    return <DbErrorNotice error={error} />;
  }

  const { inbox, chunkLabels } = data;
  const newCount = inbox.filter((thread) => thread.status === "new").length;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Inbox</h1>
          <p className="mt-1 text-sm text-slate-600">
            {inbox.length} {inbox.length === 1 ? "thread" : "threads"} from
            Postgres. {newCount} not yet seen by the agent.
          </p>
        </div>
        {newCount > 0 && (
          <RunAgentButton
            url="/api/agent/run-new"
            label={`Run agent on ${newCount} new`}
            busyLabel="Running…"
            variant="primary"
          />
        )}
      </div>

      {inbox.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No threads yet. Run <code className="font-mono">npm run db:seed</code>{" "}
          to load the demo inbox.
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {inbox.map((thread) => (
            <li key={thread.id} className="p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  {thread.subject}
                </h2>
                <span className="shrink-0 text-xs text-slate-400">
                  {relativeTime(thread.createdAt)}
                </span>
              </div>

              <div className="mt-1 text-xs text-slate-500">
                {thread.customerName} &lt;{thread.customerEmail}&gt;
              </div>

              <p className="mt-2 text-sm text-slate-600">
                {truncate(thread.preview)}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 text-xs font-medium ${
                    STATUS_STYLES[thread.status] ?? "bg-slate-100 text-slate-700"
                  }`}
                >
                  {STATUS_LABELS[thread.status] ?? thread.status}
                </span>
                {thread.category && (
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {CATEGORY_LABELS[thread.category]}
                  </span>
                )}
                {thread.urgency && (
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    urgency: {thread.urgency}
                  </span>
                )}
                {thread.sentiment && (
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {thread.sentiment}
                  </span>
                )}
                {thread.status !== "answered" && (
                  <RunAgentButton
                    url={`/api/threads/${thread.id}/run`}
                    label={thread.draft ? "Re-run agent" : "Run agent"}
                    busyLabel="Running…"
                  />
                )}
              </div>

              {thread.draft && (
                <DraftCard draft={thread.draft} chunkLabels={chunkLabels} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
