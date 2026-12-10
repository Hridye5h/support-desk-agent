"use client";

/**
 * The human-in-the-loop control: approve as written, edit then approve, or
 * reject. Only rendered for a draft whose status is still "pending".
 *
 * The textarea starts as the agent's exact words. If you send it unchanged the
 * reply is attributed to the agent; if you change anything it is attributed to
 * a human and the draft is recorded as "edited". The server decides which of
 * those happened by comparing the text — the client does not get to claim it.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DraftReview({
  draftId,
  agentBody,
}: {
  draftId: string;
  agentBody: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState(agentBody);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<null | "approve" | "reject">(null);
  const [error, setError] = useState<string | null>(null);

  const edited = body.trim() !== agentBody.trim();

  async function post(url: string, payload: unknown, kind: "approve" | "reject") {
    setBusy(kind);
    setError(null);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!result.ok) {
        setError(result.error ?? "The request failed.");
        return;
      }
      // Re-read the server components so the page shows the real new rows.
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Review</h3>
        <span className="text-xs text-slate-500">
          {edited ? "Edited — will be attributed to you" : "Unchanged — will be attributed to the agent"}
        </span>
      </div>

      <label htmlFor="reply-body" className="mt-3 block text-xs font-medium text-slate-600">
        Reply to send
      </label>
      <textarea
        id="reply-body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={12}
        className="mt-1 w-full rounded-md border border-slate-300 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-slate-500 focus:outline-none"
      />

      {edited && (
        <button
          type="button"
          onClick={() => setBody(agentBody)}
          className="mt-2 text-xs text-slate-500 underline hover:text-slate-800"
        >
          Reset to the agent&apos;s wording
        </button>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => post(`/api/drafts/${draftId}/approve`, { body }, "approve")}
          disabled={busy !== null || body.trim().length === 0}
          className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-600 disabled:bg-slate-400"
        >
          {busy === "approve"
            ? "Sending…"
            : edited
              ? "Send my edited reply"
              : "Approve & send as written"}
        </button>

        {!rejecting && (
          <button
            type="button"
            onClick={() => setRejecting(true)}
            disabled={busy !== null}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:text-slate-400"
          >
            Reject
          </button>
        )}
      </div>

      {rejecting && (
        // Two-step on purpose: rejecting records a reason, so it asks for one
        // rather than firing on the first click.
        <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3">
          <label htmlFor="reject-note" className="block text-xs font-medium text-slate-600">
            Why are you rejecting this? (optional, stored on the draft)
          </label>
          <input
            id="reject-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g. quoted the wrong policy"
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs focus:border-slate-500 focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => post(`/api/drafts/${draftId}/reject`, { note }, "reject")}
              disabled={busy !== null}
              className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600 disabled:bg-slate-400"
            >
              {busy === "reject" ? "Rejecting…" : "Confirm reject"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRejecting(false);
                setNote("");
              }}
              disabled={busy !== null}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white"
            >
              Cancel
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Rejecting sends nothing. The thread goes back to{" "}
            <strong className="font-semibold">Needs human</strong>.
          </p>
        </div>
      )}

      {error && (
        <p className="mt-3 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-800" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
