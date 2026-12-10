"use client";

/**
 * Posts to an agent endpoint, then calls router.refresh() so the server
 * components re-read Postgres and the page shows the real new rows. No
 * optimistic UI and no client-side state for the result: what you see after
 * the click is what is actually in the database.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RunAgentButton({
  url,
  label,
  busyLabel,
  variant = "secondary",
}: {
  url: string;
  label: string;
  busyLabel: string;
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(url, { method: "POST" });
      const body = await response.json();
      if (!body.ok) {
        setError(body.error ?? "The request failed.");
        return;
      }
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  const styles =
    variant === "primary"
      ? "bg-slate-900 text-white hover:bg-slate-700 disabled:bg-slate-400"
      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:text-slate-400";

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className={`rounded-md px-3 py-1.5 text-xs font-medium ${styles}`}
      >
        {busy ? busyLabel : label}
      </button>
      {error && (
        <span className="text-xs text-red-700" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
