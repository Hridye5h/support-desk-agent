import { asc, desc } from "drizzle-orm";
import { getDb } from "@/db";
import { kbChunks, kbDocuments } from "@/db/schema";
import DbErrorNotice from "@/components/DbErrorNotice";
import KbIngestForm from "@/components/KbIngestForm";
import { absoluteTime } from "@/lib/format";

export const dynamic = "force-dynamic";

async function loadKnowledge() {
  const db = getDb();

  const documents = await db
    .select()
    .from(kbDocuments)
    .orderBy(desc(kbDocuments.createdAt));

  const chunks = await db
    .select({
      id: kbChunks.id,
      documentId: kbChunks.documentId,
      chunkIndex: kbChunks.chunkIndex,
      content: kbChunks.content,
    })
    .from(kbChunks)
    .orderBy(asc(kbChunks.chunkIndex));

  // Group once, in memory: a few dozen chunks, and it keeps the page to two
  // queries instead of one per document.
  const chunksByDocument = new Map<string, typeof chunks>();
  for (const chunk of chunks) {
    const existing = chunksByDocument.get(chunk.documentId);
    if (existing) existing.push(chunk);
    else chunksByDocument.set(chunk.documentId, [chunk]);
  }

  return { documents, chunksByDocument, totalChunks: chunks.length };
}

export default async function KnowledgePage() {
  let data: Awaited<ReturnType<typeof loadKnowledge>>;
  try {
    data = await loadKnowledge();
  } catch (error) {
    return <DbErrorNotice error={error} />;
  }

  const { documents, chunksByDocument, totalChunks } = data;

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Knowledge</h1>
      <p className="mt-1 text-sm text-slate-600">
        {documents.length} document{documents.length === 1 ? "" : "s"} →{" "}
        {totalChunks} retrieval chunk{totalChunks === 1 ? "" : "s"}. These are
        the only facts the agent is allowed to use.
      </p>

      <div className="mt-6">
        <KbIngestForm />
      </div>

      <h2 className="mt-8 text-sm font-semibold text-slate-900">Documents</h2>

      {documents.length === 0 ? (
        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-900">
            The knowledge base is empty.
          </p>
          <p className="mt-2 text-sm text-slate-600">
            With nothing to retrieve, the agent will escalate every thread —
            which is the correct behaviour, not a bug. Add a document above, or
            run <code className="font-mono">npm run db:seed</code> for the demo
            set.
          </p>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {documents.map((document) => {
            const documentChunks = chunksByDocument.get(document.id) ?? [];
            return (
              <li
                key={document.id}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {document.title}
                  </h3>
                  <span className="text-xs text-slate-400">
                    {documentChunks.length} chunk
                    {documentChunks.length === 1 ? "" : "s"} · source{" "}
                    {document.source} · added {absoluteTime(document.createdAt)}
                  </span>
                </div>

                <details className="border-t border-slate-200">
                  <summary className="cursor-pointer px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    Show the stored chunks
                  </summary>
                  {documentChunks.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-slate-500">
                      This document has no chunks, which means the agent can
                      never retrieve it.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 border-t border-slate-100">
                      {documentChunks.map((chunk) => (
                        <li key={chunk.id} className="bg-slate-50 px-4 py-3">
                          <div className="text-[11px] text-slate-400">
                            chunk #{chunk.chunkIndex} ·{" "}
                            <code className="font-mono">{chunk.id}</code> ·{" "}
                            {chunk.content.length} chars
                          </div>
                          <pre className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                            {chunk.content}
                          </pre>
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
