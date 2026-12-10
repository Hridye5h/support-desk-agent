/**
 * Step 2 of the pipeline: retrieve the knowledge-base chunks most likely to
 * answer the customer's message.
 *
 * Scoring is BM25 — the standard keyword ranking function — not embeddings.
 * Three reasons: it needs no API key (so the demo and the evals run with zero
 * secrets), it is fully deterministic (so an eval score means something), and
 * it is about thirty lines I can explain line by line. The tradeoff is real:
 * BM25 matches words, not meaning, so a customer who says "grinder is knackered"
 * instead of "grinder is broken" retrieves nothing. That is exactly the case the
 * confidence gate is there to catch and escalate.
 *
 * This module is a pure function over an array of chunks — it never touches the
 * database — so it can be tested and tuned without a Postgres connection.
 */
import { tokenize, uniqueTokens } from "./tokenize";

export type KbChunk = {
  id: string;
  documentTitle: string;
  chunkIndex: number;
  content: string;
};

export type RetrievedChunk = KbChunk & {
  score: number;
  /** Which query terms this chunk actually contains — shown in the UI. */
  matchedTerms: string[];
};

export type RetrievalResult = {
  chunks: RetrievedChunk[];
  /**
   * Share of the query's content words that appear anywhere in the returned
   * chunks, 0..1. This is the "is this even in our knowledge base?" signal the
   * confidence gate uses — a plain ratio, so it is comparable across queries in
   * a way raw BM25 scores are not.
   */
  coverage: number;
  queryTerms: string[];
};

// Standard BM25 constants. k1 controls how fast term frequency saturates,
// b how strongly long chunks are penalised. These are the usual defaults.
const K1 = 1.5;
const B = 0.75;

export function retrieve(
  query: string,
  chunks: KbChunk[],
  topK = 3,
): RetrievalResult {
  const queryTerms = uniqueTokens(query);
  if (chunks.length === 0 || queryTerms.length === 0) {
    return { chunks: [], coverage: 0, queryTerms };
  }

  // The document title is scored along with the body: "Shipping & Delivery"
  // carries the topic, and without it a question about "delivery" would miss a
  // chunk that only ever says "shipping".
  const docs = chunks.map((chunk) => ({
    chunk,
    terms: tokenize(`${chunk.documentTitle}\n${chunk.content}`),
  }));

  const avgLength =
    docs.reduce((sum, doc) => sum + doc.terms.length, 0) / docs.length;

  // How many chunks contain each query term, for the inverse document frequency.
  const chunksContaining = new Map<string, number>();
  for (const term of queryTerms) {
    chunksContaining.set(
      term,
      docs.filter((doc) => doc.terms.includes(term)).length,
    );
  }

  const scored: RetrievedChunk[] = docs.map(({ chunk, terms }) => {
    const counts = new Map<string, number>();
    for (const term of terms) counts.set(term, (counts.get(term) ?? 0) + 1);

    let score = 0;
    const matchedTerms: string[] = [];

    for (const term of queryTerms) {
      const frequency = counts.get(term) ?? 0;
      if (frequency === 0) continue;
      matchedTerms.push(term);

      const n = chunksContaining.get(term) ?? 0;
      // Smoothed IDF: rare terms are worth more than common ones.
      const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
      const norm = 1 - B + B * (terms.length / avgLength);
      score += idf * ((frequency * (K1 + 1)) / (frequency + K1 * norm));
    }

    return { ...chunk, score, matchedTerms };
  });

  const top = scored
    .filter((chunk) => chunk.score > 0)
    // Ties break on title then chunk index, never on id: ids are regenerated
    // on every reseed, so breaking ties with them would make eval runs differ
    // between two databases seeded from identical data.
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.documentTitle.localeCompare(b.documentTitle) ||
        a.chunkIndex - b.chunkIndex,
    )
    .slice(0, topK);

  // Coverage is measured over the chunks we actually return, not the whole KB:
  // a term that only appears in a chunk the agent never sees did not help it.
  const covered = new Set(top.flatMap((chunk) => chunk.matchedTerms));
  const coverage = covered.size / queryTerms.length;

  return { chunks: top, coverage, queryTerms };
}
