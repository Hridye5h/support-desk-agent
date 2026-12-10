"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Runs the committed eval set. Real states only: it reports how long the run
 * took and what it scored, or the actual error, and never a spinner that
 * resolves into invented numbers.
 */
export default function RunEvalsButton({ caseCount }: { caseCount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/evals/run", { method: "POST" });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error ?? "The run failed.");
        return;
      }
      // Re-read the server components so the scoreboard and history update.
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The run failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={run}
        disabled={busy || caseCount === 0}
        className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {busy
          ? `Running ${caseCount} cases…`
          : `Run evals (${caseCount} cases)`}
      </button>
      {busy && (
        <p className="mt-2 text-xs text-slate-500">
          Each case goes through the full pipeline one at a time — retrieve,
          classify, draft, gate — so this takes a moment.
        </p>
      )}
      {error !== null && (
        <p className="mt-2 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
