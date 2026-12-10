/**
 * Tokenising for retrieval. Deterministic and dependency-free, so the same
 * query always produces the same chunks and the evals are reproducible.
 */

/**
 * Words carrying no retrieval signal. Short list on purpose: an aggressive
 * stopword list silently deletes real query terms (we keep "free", "pay",
 * "open", "back", which all matter in support questions).
 */
const STOPWORDS = new Set([
  "a","about","all","am","an","and","any","are","as","at","be","been","being",
  "but","by","can","could","did","do","does","doing","for","from","get","got",
  "had","has","have","having","he","her","hey","hi","him","his","how","i","if",
  "in","into","is","it","its","just","me","my","no","not","of","on","or","our",
  "out","please","she","should","so","some","such","than","thanks","that","the",
  "their","them","then","there","these","they","this","those","to","too","us",
  "very","was","we","were","what","when","where","which","who","why","will",
  "with","would","you","your",
]);

/** Checked in order; the first match wins, then a doubled consonant is dropped. */
const SUFFIXES = ["ing", "ies", "ied", "es", "ed", "ly", "s", "y", "e"];

/**
 * A crude suffix stripper, deliberately not a real Porter stemmer. It exists
 * only so that "bags"/"bag", "arrives"/"arrived" and "shipping"/"ship" land on
 * the same token. Nine readable lines beat a dependency we would have to
 * explain, and determinism matters more here than linguistic correctness.
 */
export function stem(raw: string): string {
  let token = raw;
  for (const suffix of SUFFIXES) {
    if (token.length >= suffix.length + 3 && token.endsWith(suffix)) {
      token = token.slice(0, -suffix.length);
      break;
    }
  }
  // "shipping" -> "shipp" -> "ship"; "stopped" -> "stopp" -> "stop".
  if (token.length > 3 && token[token.length - 1] === token[token.length - 2]) {
    token = token.slice(0, -1);
  }
  return token;
}

/** Lowercase, split on anything that is not a letter or digit, stem, de-noise. */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !STOPWORDS.has(word))
    .map(stem);
}

/** Tokenize and drop duplicates, preserving first-seen order. */
export function uniqueTokens(text: string): string[] {
  return [...new Set(tokenize(text))];
}
