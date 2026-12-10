/**
 * Shows what the agent produced for a thread: the draft, its confidence, the
 * chunks it cited, and — when the gate tripped — the reason a human must take
 * it. Read-only. Approving, editing and rejecting is Phase 3.
 */
export type DraftView = {
  id: string;
  body: string;
  confidence: number;
  needsHuman: boolean;
  needsHumanReason: string | null;
  citations: string[];
  provider: string;
  latencyMs: number | null;
};

export default function DraftCard({
  draft,
  chunkLabels,
}: {
  draft: DraftView;
  /** chunk id -> "Document title #index", so citations are readable. */
  chunkLabels: Map<string, string>;
}) {
  return (
    <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        <span>
          confidence{" "}
          <strong className="font-semibold text-slate-800">
            {draft.confidence.toFixed(2)}
          </strong>
        </span>
        <span>
          {draft.citations.length} citation
          {draft.citations.length === 1 ? "" : "s"}
        </span>
        <span>provider {draft.provider}</span>
        {draft.latencyMs !== null && <span>{draft.latencyMs}ms</span>}
      </div>

      {draft.needsHuman && draft.needsHumanReason && (
        <p className="mt-2 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
          <strong className="font-semibold">Held for a human:</strong>{" "}
          {draft.needsHumanReason}
        </p>
      )}

      {/* Native <details>: collapsible with no JavaScript and no state to manage. */}
      <details className="mt-2">
        <summary className="cursor-pointer text-xs font-medium text-slate-700">
          Draft reply
        </summary>
        <pre className="mt-2 whitespace-pre-wrap rounded border border-slate-200 bg-white p-3 text-xs text-slate-800">
          {draft.body}
        </pre>
      </details>

      {draft.citations.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-medium text-slate-700">
            Cited knowledge-base chunks
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600">
            {draft.citations.map((chunkId) => (
              <li key={chunkId}>
                {chunkLabels.get(chunkId) ?? "(chunk no longer in the KB)"}{" "}
                <code className="font-mono text-slate-400">{chunkId}</code>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
