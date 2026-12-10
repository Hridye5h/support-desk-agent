/**
 * The part that proves the agent is grounded.
 *
 * A draft that claims citations without letting you read them is
 * indistinguishable from a hallucination. So each citation here expands to the
 * *exact stored text* of that `kb_chunks` row — fetched from the database by id
 * on this request, not re-derived from the document and not re-chunked. If a
 * chunk has since been deleted, that is shown as a missing citation rather than
 * quietly hidden.
 *
 * Uses native <details>, so it works with no JavaScript and no client state.
 */
export type CitedChunk = {
  id: string;
  documentTitle: string;
  chunkIndex: number;
  content: string;
};

export default function CitationList({
  citedIds,
  chunks,
}: {
  /** Ids the draft claims, in citation order. */
  citedIds: string[];
  /** The rows actually found in the database, keyed by id. */
  chunks: Map<string, CitedChunk>;
}) {
  if (citedIds.length === 0) {
    return (
      <div className="rounded-md border border-slate-200 bg-white p-3">
        <p className="text-xs text-slate-600">
          <strong className="font-semibold">No citations.</strong> The agent did
          not ground this draft in any knowledge-base chunk — which is why the
          gate held it for a human.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {citedIds.map((id, position) => {
        const chunk = chunks.get(id);

        if (!chunk) {
          return (
            <li
              key={id}
              className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <strong className="font-semibold">[{position + 1}]</strong> This
              draft cites <code className="font-mono">{id}</code>, which is no
              longer in the knowledge base.
            </li>
          );
        }

        return (
          <li
            key={id}
            className="overflow-hidden rounded-md border border-slate-200 bg-white"
          >
            <details>
              <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50">
                [{position + 1}] {chunk.documentTitle} · chunk #
                {chunk.chunkIndex}
                <span className="ml-2 font-normal text-slate-400">
                  click to read the stored text
                </span>
              </summary>
              <div className="border-t border-slate-200 bg-slate-50 px-3 py-3">
                <pre className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                  {chunk.content}
                </pre>
                <p className="mt-2 text-[11px] text-slate-400">
                  kb_chunks.id ={" "}
                  <code className="font-mono">{chunk.id}</code> — read from
                  Postgres on this request
                </p>
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
