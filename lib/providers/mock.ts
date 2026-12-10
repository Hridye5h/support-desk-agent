/**
 * The MOCK provider: a deterministic, rule-based stand-in for a language model.
 *
 * Honest framing, because this matters: MOCK is NOT a language model and does
 * not pretend to be one. It is a keyword classifier plus an extractive
 * composer. It exists so that
 *   - the deployed demo URL works for a grader with no API key at all, and
 *   - an eval score is reproducible: same input, byte-identical output, always.
 *
 * It is also deliberately not a canned lookup table keyed on the seeded
 * messages. If it were, typing a brand-new message in a live demo would return
 * nothing, and the eval set would only be measuring whether we remembered the
 * answers. The rules work on arbitrary input — worse than a real model, but
 * genuinely working.
 *
 * Every keyword list and number it uses is data in lib/config.ts. This file is
 * only the logic.
 */
import {
  CATEGORIES,
  CATEGORY_RULES,
  CLASSIFIER_CONFIDENCE_BY_HITS,
  DRAFT_CONFIDENCE,
  HIGH_URGENCY_KEYWORDS,
  NEGATIVE_KEYWORDS,
  NEVER_LOW_URGENCY,
  POSITIVE_KEYWORDS,
  PROBLEM_KEYWORDS,
  SENSITIVE_KEYWORDS,
  type Category,
  type Sentiment,
  type Urgency,
} from "../config";
import {
  classificationSchema,
  draftSchema,
  type Classification,
  type ClassifyInput,
  type DraftInput,
  type DraftResult,
  type LlmProvider,
} from "../llm";

function countHits(haystack: string, needles: string[]): number {
  return needles.filter((needle) => haystack.includes(needle)).length;
}

/** Categories in matching order: lowest `priority` number is checked first. */
const CATEGORIES_BY_PRIORITY: Category[] = [...CATEGORIES].sort(
  (a, b) => CATEGORY_RULES[a].priority - CATEGORY_RULES[b].priority,
);

function classifyCategory(text: string): { category: Category; hits: number } {
  let best: { category: Category; hits: number } = { category: "other", hits: 0 };
  for (const category of CATEGORIES_BY_PRIORITY) {
    const hits = countHits(text, CATEGORY_RULES[category].keywords);
    // Strictly greater, so the higher-priority category wins a tie.
    if (hits > best.hits) best = { category, hits };
  }
  return best;
}

function classifyUrgency(text: string, category: Category): Urgency {
  if (countHits(text, HIGH_URGENCY_KEYWORDS) > 0) return "high";
  if (
    NEVER_LOW_URGENCY.includes(category) ||
    countHits(text, SENSITIVE_KEYWORDS) > 0 ||
    countHits(text, PROBLEM_KEYWORDS) > 0
  ) {
    return "normal";
  }
  return "low";
}

function classifySentiment(text: string): Sentiment {
  const negative = countHits(text, NEGATIVE_KEYWORDS);
  const positive = countHits(text, POSITIVE_KEYWORDS);
  if (negative > positive) return "negative";
  if (positive > negative) return "positive";
  return "neutral";
}

function confidenceFromHits(hits: number): number {
  const index = Math.min(hits, CLASSIFIER_CONFIDENCE_BY_HITS.length - 1);
  return CLASSIFIER_CONFIDENCE_BY_HITS[index];
}

/* ------------------------------------------------------------------ drafting */

/** Splits on sentence-ending punctuation followed by whitespace. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence.length > 0);
}

/**
 * The sentence in a chunk that shares the most query terms with the customer,
 * or null if none do. Extractive on purpose: the reply quotes the policy
 * verbatim, which means a grounded draft cannot drift from what the KB says.
 */
function bestSentence(chunkContent: string, matchedTerms: string[]): string | null {
  let best: { sentence: string; score: number } | null = null;
  for (const sentence of sentences(chunkContent)) {
    const lower = sentence.toLowerCase();
    const score = matchedTerms.filter((term) => lower.includes(term)).length;
    if (score > 0 && (best === null || score > best.score)) {
      best = { sentence, score };
    }
  }
  return best?.sentence ?? null;
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "there";
}

/* ------------------------------------------------------------------ provider */

export function mockProvider(): LlmProvider {
  return {
    name: "MOCK",

    async classify(input: ClassifyInput): Promise<Classification> {
      // Subject and body together: "Where is my order?" in the subject is as
      // strong a signal as anything in the message.
      const text = `${input.subject}\n${input.message}`.toLowerCase();

      const { category, hits } = classifyCategory(text);
      const urgency = classifyUrgency(text, category);
      const sentiment = classifySentiment(text);

      const reasoning =
        hits === 0
          ? "No category keywords matched, so this is filed as other with low confidence."
          : `Matched ${hits} ${category} keyword${hits === 1 ? "" : "s"}; urgency ${urgency}, sentiment ${sentiment}.`;

      // Parsed, not just returned: the MOCK provider is held to the same
      // contract as a real model, so a bug in these rules fails here.
      return classificationSchema.parse({
        category,
        urgency,
        sentiment,
        confidence: confidenceFromHits(hits),
        reasoning,
      });
    },

    async draft(input: DraftInput): Promise<DraftResult> {
      const used: { id: string; sentence: string }[] = [];

      for (const chunk of input.chunks) {
        const sentence = bestSentence(chunk.content, chunk.matchedTerms);
        if (sentence) used.push({ id: chunk.id, sentence });
      }

      const greeting = `Hi ${firstName(input.customerName)},`;

      if (used.length === 0) {
        // Nothing retrieved means nothing to say. The honest draft says so
        // rather than inventing a policy; the gate also flags this thread.
        return draftSchema.parse({
          reply: [
            greeting,
            "",
            "Thanks for getting in touch. I could not find anything in our help centre that answers this, so I am passing it to a colleague who can give you a proper answer.",
            "",
            "Brewhaus Coffee Co. Support",
          ].join("\n"),
          citedChunkIds: [],
          confidence: DRAFT_CONFIDENCE.ungrounded,
        });
      }

      const reply = [
        greeting,
        "",
        "Thanks for getting in touch — here is what our policy says:",
        "",
        used.map((entry) => entry.sentence).join(" "),
        "",
        "Hope that helps — just reply here if anything is unclear.",
        "",
        "Brewhaus Coffee Co. Support",
      ].join("\n");

      return draftSchema.parse({
        reply,
        citedChunkIds: used.map((entry) => entry.id),
        confidence: Math.min(
          DRAFT_CONFIDENCE.max,
          DRAFT_CONFIDENCE.base + DRAFT_CONFIDENCE.perCitedChunk * used.length,
        ),
      });
    },
  };
}
