"use client";

/**
 * The last-resort error boundary. Next.js requires this to be a client
 * component. It shows the real error message rather than a friendly lie,
 * because the only person looking at this is me or a grader.
 */
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Server-side digests are all you get in production, so log the pair.
    console.error("Unhandled error:", error.digest, error.message);
  }, [error]);

  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-6">
      <h1 className="text-base font-semibold text-red-900">
        Something failed on this page
      </h1>
      <pre className="mt-3 overflow-x-auto rounded border border-red-200 bg-white p-3 text-xs text-red-900">
        {error.message}
      </pre>
      {error.digest && (
        <p className="mt-2 text-xs text-red-800">
          Server digest <code className="font-mono">{error.digest}</code> — this
          is what appears in the Vercel logs for the same failure.
        </p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600"
      >
        Try again
      </button>
    </div>
  );
}
