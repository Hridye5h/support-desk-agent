"use client";

/**
 * Paste knowledge-base text, chunk it, store it.
 *
 * The chunk count that appears after submitting is the number the server
 * actually inserted into `kb_chunks` — it comes back in the response, it is not
 * estimated on the client. That is the point: it is visibly real.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";

type Result = {
  title: string;
  chunkCount: number;
  charCount: number;
  documentId: string;
};

const EXAMPLE_TITLE = "Gift Cards & Gifting";
const EXAMPLE_CONTENT = `Brewhaus gift cards come in $25, $50 and $100 and are delivered by email
within a few minutes of purchase. They never expire.

A gift card can be used on coffee, equipment and subscriptions, and can be
split across more than one order. Any unused balance stays on the card.

We cannot refund a gift card to the original payment method once it has been
emailed, but we can transfer the balance to a different email address if you
sent it to the wrong person.

If you want a note in the box, add it in the "gift message" field at checkout
and we will write it on a card by hand. We do not include prices on gift orders.`;

export default function KbIngestForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/kb/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content }),
      });
      const body = await response.json();

      if (!body.ok) {
        setError(body.error ?? "The request failed.");
        return;
      }

      setResult({
        title: body.title,
        chunkCount: body.chunkCount,
        charCount: body.charCount,
        documentId: body.documentId,
      });
      setTitle("");
      setContent("");
      // Re-read the server component so the new document appears in the list.
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">
        Add a document to the knowledge base
      </h2>
      <p className="mt-1 text-xs text-slate-500">
        Split on blank lines into paragraphs, then packed into chunks. A document
        added here is retrievable by the agent on the very next run.
      </p>

      <label htmlFor="kb-title" className="mt-4 block text-xs font-medium text-slate-600">
        Title
      </label>
      <input
        id="kb-title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="e.g. Gift Cards & Gifting"
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
        required
      />

      <label htmlFor="kb-content" className="mt-4 block text-xs font-medium text-slate-600">
        Policy / FAQ text
      </label>
      <textarea
        id="kb-content"
        value={content}
        onChange={(event) => setContent(event.target.value)}
        rows={10}
        placeholder="Paste the policy text. Separate paragraphs with a blank line."
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
        required
      />

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-400"
        >
          {busy ? "Chunking & storing…" : "Chunk & store"}
        </button>
        <button
          type="button"
          onClick={() => {
            setTitle(EXAMPLE_TITLE);
            setContent(EXAMPLE_CONTENT);
          }}
          disabled={busy}
          className="text-xs text-slate-500 underline hover:text-slate-800 disabled:text-slate-300"
        >
          Fill in an example
        </button>
      </div>

      {result && (
        <div className="mt-4 rounded border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          Stored <strong className="font-semibold">{result.title}</strong> as{" "}
          <strong className="font-semibold">{result.chunkCount} chunk
          {result.chunkCount === 1 ? "" : "s"}</strong> from{" "}
          {result.charCount.toLocaleString("en-GB")} characters. The agent can
          cite it on the next run — try it from the{" "}
          <a href="/inbox/new" className="underline">
            new message
          </a>{" "}
          form.
        </div>
      )}

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-800" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
