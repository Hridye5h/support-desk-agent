/**
 * The thread-status pill. Here rather than in lib/config.ts because colour and
 * wording are presentation, not agent behaviour — and because the Inbox and the
 * thread detail page must never disagree about what a status looks like.
 */
import type { ThreadStatus } from "@/lib/config";

const STYLES: Record<ThreadStatus, string> = {
  new: "bg-slate-100 text-slate-700",
  drafted: "bg-blue-100 text-blue-800",
  needs_human: "bg-amber-100 text-amber-900",
  answered: "bg-emerald-100 text-emerald-800",
};

const LABELS: Record<ThreadStatus, string> = {
  new: "New",
  drafted: "Draft ready",
  needs_human: "Needs human",
  answered: "Answered",
};

export default function StatusBadge({ status }: { status: ThreadStatus }) {
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  );
}

export function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
      {children}
    </span>
  );
}
