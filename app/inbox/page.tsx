import { asc, desc } from "drizzle-orm";
import { getDb } from "@/db";
import { messages, threads } from "@/db/schema";
import DbErrorNotice from "@/components/DbErrorNotice";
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

  // Two plain queries instead of one join with a window function: there are
  // fifteen threads, and "fetch rows, build a Map" is code I can read out loud.
  const threadRows = await db
    .select()
    .from(threads)
    .orderBy(desc(threads.createdAt));

  const messageRows = await db
    .select()
    .from(messages)
    .orderBy(asc(messages.createdAt));

  const firstCustomerMessage = new Map<string, string>();
  for (const message of messageRows) {
    if (message.role === "customer" && !firstCustomerMessage.has(message.threadId)) {
      firstCustomerMessage.set(message.threadId, message.body);
    }
  }

  return threadRows.map((thread) => ({
    ...thread,
    preview: firstCustomerMessage.get(thread.id) ?? "",
  }));
}

export default async function InboxPage() {
  let inbox: Awaited<ReturnType<typeof loadInbox>>;
  try {
    inbox = await loadInbox();
  } catch (error) {
    return <DbErrorNotice error={error} />;
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">Inbox</h1>
        <p className="mt-1 text-sm text-slate-600">
          {inbox.length} {inbox.length === 1 ? "thread" : "threads"} from
          Postgres. Threads are unclassified until the agent pipeline runs on
          them — that is Phase 2, not yet built.
        </p>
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

              <div className="mt-3 flex flex-wrap gap-2">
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
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
