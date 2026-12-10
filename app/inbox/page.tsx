import Link from "next/link";
import { asc, desc } from "drizzle-orm";
import { getDb } from "@/db";
import { drafts, messages, threads } from "@/db/schema";
import DbErrorNotice from "@/components/DbErrorNotice";
import RunAgentButton from "@/components/RunAgentButton";
import StatusBadge, { Pill } from "@/components/StatusBadge";
import { relativeTime, truncate } from "@/lib/format";
import { CATEGORY_RULES } from "@/lib/config";

// Every read here is live Postgres, so there is nothing to prerender at build
// time. Without this, `next build` would try to render the page without a
// database and fail the deploy.
export const dynamic = "force-dynamic";

async function loadInbox() {
  const db = getDb();

  // Three plain queries and two Maps instead of one query with window
  // functions. At fifteen threads the difference is noise, and "fetch rows,
  // build a Map" is code I can read out loud.
  const threadRows = await db
    .select()
    .from(threads)
    .orderBy(desc(threads.createdAt));

  const messageRows = await db
    .select()
    .from(messages)
    .orderBy(asc(messages.createdAt));

  const draftRows = await db.select().from(drafts).orderBy(asc(drafts.createdAt));

  const firstCustomerMessage = new Map<string, string>();
  for (const message of messageRows) {
    if (message.role === "customer" && !firstCustomerMessage.has(message.threadId)) {
      firstCustomerMessage.set(message.threadId, message.body);
    }
  }

  // Oldest-first ordering means the last write for a thread wins — that is the
  // most recent draft, which is the one a reviewer should see.
  const latestDraft = new Map<string, (typeof draftRows)[number]>();
  for (const draft of draftRows) latestDraft.set(draft.threadId, draft);

  return threadRows.map((thread) => ({
    ...thread,
    preview: firstCustomerMessage.get(thread.id) ?? "",
    draft: latestDraft.get(thread.id) ?? null,
  }));
}

export default async function InboxPage() {
  let inbox: Awaited<ReturnType<typeof loadInbox>>;
  try {
    inbox = await loadInbox();
  } catch (error) {
    return <DbErrorNotice error={error} />;
  }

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
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/inbox/new"
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            New customer message
          </Link>
          {newCount > 0 && (
            <RunAgentButton
              url="/api/agent/run-new"
              label={`Run agent on ${newCount} new`}
              busyLabel="Running…"
              variant="primary"
            />
          )}
        </div>
      </div>

      {inbox.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <p className="text-sm font-medium text-slate-900">The inbox is empty.</p>
          <p className="mt-2 text-sm text-slate-600">
            Run <code className="font-mono">npm run db:seed</code> to load the
            demo inbox, or add one with{" "}
            <Link href="/inbox/new" className="underline">
              New customer message
            </Link>
            .
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {inbox.map((thread) => (
            <li key={thread.id} className="p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link
                  href={`/inbox/${thread.id}`}
                  className="text-sm font-semibold text-slate-900 underline-offset-2 hover:underline"
                >
                  {thread.subject}
                </Link>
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
                <StatusBadge status={thread.status} />
                {thread.category && (
                  <Pill>{CATEGORY_RULES[thread.category].label}</Pill>
                )}
                {thread.urgency && <Pill>urgency: {thread.urgency}</Pill>}
                {thread.sentiment && <Pill>{thread.sentiment}</Pill>}
                {thread.status !== "answered" && (
                  <RunAgentButton
                    url={`/api/threads/${thread.id}/run`}
                    label={thread.draft ? "Re-run agent" : "Run agent"}
                    busyLabel="Running…"
                  />
                )}
              </div>

              {thread.draft && (
                <p className="mt-2 text-xs text-slate-500">
                  {thread.draft.needsHuman ? (
                    <>
                      <strong className="font-semibold text-amber-800">
                        Held for a human:
                      </strong>{" "}
                      {truncate(thread.draft.needsHumanReason ?? "", 110)}{" "}
                    </>
                  ) : (
                    <>Draft ready. </>
                  )}
                  confidence {thread.draft.confidence.toFixed(2)} ·{" "}
                  {thread.draft.citations.length} citation
                  {thread.draft.citations.length === 1 ? "" : "s"} ·{" "}
                  <Link
                    href={`/inbox/${thread.id}`}
                    className="underline hover:text-slate-800"
                  >
                    review
                  </Link>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
