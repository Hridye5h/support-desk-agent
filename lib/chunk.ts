/**
 * Splits a knowledge-base document into retrieval chunks.
 *
 * Deterministic and dependency-free: the same text always yields the same
 * chunks, which is what makes the evals reproducible. The rule is simple —
 * split on blank lines into paragraphs, then greedily pack paragraphs into
 * chunks of at most CHUNKING.maxChars. A paragraph is never split in half, so a
 * chunk is always a complete, quotable unit of the policy it came from.
 *
 * To change the chunk SIZE, edit CHUNKING in lib/config.ts.
 * To change the chunking ALGORITHM, edit this function.
 */
import { CHUNKING } from "./config";

export function chunkDocument(
  content: string,
  maxChars: number = CHUNKING.maxChars,
): string[] {
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    if (current.length === 0) {
      current = paragraph;
    } else if (current.length + 2 + paragraph.length <= maxChars) {
      current = `${current}\n\n${paragraph}`;
    } else {
      chunks.push(current);
      current = paragraph;
    }
  }
  if (current.length > 0) chunks.push(current);

  return chunks;
}
