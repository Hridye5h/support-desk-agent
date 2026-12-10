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
 * answers. The rules below work on arbitrary input — worse than a real model,
 * but genuinely working.
 */
import type {
  Classification,
  ClassifyInput,
  DraftInput,
  DraftResult,
  LlmProvider,
} from "../llm";
import { classificationSchema, draftSchema } from "../llm";
import type { Category, Sentiment, Urgency } from "../types";

/* ----------------------------------------------------------- classification */

/**
 * Category keyword rules, checked in order. Order is the tie-break, so the more
 * specific categories come first: "wholesale" before "shipping" because a cafe
 * asking about bulk delivery is a wholesale lead, not a delivery question.
 */
const CATEGORY_RULES: { category: Category; keywords: string[] }[] = [
  {
    category: "wholesale",
    keywords: [
      "wholesale", "bulk", "net-30", "net 30", "reseller", "distributor",
      "trade price", "our cafe", "our shop", "per week", "a week",
    ],
  },
  {
    category: "returns",
    keywords: [
      "refund", "return", "money back", "chargeback", "damaged", "crushed",
      "split open", "stale", "replacement", "send it back", "swap",
    ],
  },
  {
    category: "billing",
    keywords: [
      "charged", "charge", "double", "duplicate", "invoice", "payment",
      "discount code", "promo", "coupon", "declined", "receipt", "card ending",
    ],
  },
  {
    category: "subscription",
    keywords: [
      "subscription", "subscribe", "pause", "skip", "resume", "deliveries",
      "every two weeks", "manage subscription",
    ],
  },
  {
    category: "shipping",
    keywords: [
      "shipping", "tracking", "delivery", "deliver", "arrive", "customs",
      "courier", "parcel", "address", "dispatch", "where is my order",
    ],
  },
  {
    category: "technical",
    keywords: [
      "grinder", "burr", "motor", "warranty", "not working", "stopped working",
      "faulty", "defective", "broken", "kettle", "spinning", "died",
    ],
  },
  {
    category: "product",
    keywords: [
      "decaf", "caffeine", "roast", "allergen", "allergy", "beans", "grind",
      "moka", "espresso", "blend", "flavour", "flavor", "taste", "nut",
    ],
  },
];

/** Any of these means a human needs to see it today. */
const HIGH_URGENCY = [
  "attorney", "lawyer", "legal", "lawsuit", "chargeback", "dispute",
  "unacceptable", "urgent", "asap", "immediately", "today", "crushed",
  "damaged", "stopped working", "not working", "furious", "second time",
];

/** Health, money and breakage: not an emergency, but not a browse either. */
const PROBLEM_WORDS = [
  "broken", "faulty", "defective", "died", "dead", "missing", "lost", "wrong",
  "charged", "refund", "delay", "delayed", "stale", "split", "doesn't work",
  "hasn't", "never arrived",
];

const SENSITIVE_WORDS = [
  "medical", "doctor", "allergy", "allergic", "pregnant", "health", "asthma",
];

const NEGATIVE_WORDS = [
  "unacceptable", "furious", "angry", "disappointed", "ridiculous", "terrible",
  "awful", "attorney", "chargeback", "second time", "again", "still waiting",
  "worst", "frustrated",
];

const POSITIVE_WORDS = [
  "thanks", "thank you", "love", "great", "appreciate", "happy", "excited",
  "brilliant", "lovely", "gift",
];

function countHits(haystack: string, needles: string[]): number {
  return needles.filter((needle) => haystack.includes(needle)).length;
}

function classifyCategory(text: string): { category: Category; hits: number } {
  let best: { category: Category; hits: number } = {
    category: "other",
    hits: 0,
  };
  for (const rule of CATEGORY_RULES) {
    const hits = countHits(text, rule.keywords);
    // Strictly greater, so earlier (more specific) rules win ties.
    if (hits > best.hits) best = { category: rule.category, hits };
  }
  return best;
}

function classifyUrgency(text: string, category: Category): Urgency {
  if (countHits(text, HIGH_URGENCY) > 0) return "high";
  if (
    category === "wholesale" ||
    countHits(text, SENSITIVE_WORDS) > 0 ||
    countHits(text, PROBLEM_WORDS) > 0
  ) {
    return "normal";
  }
  return "low";
}

function classifySentiment(text: string): Sentiment {
  const negative = countHits(text, NEGATIVE_WORDS);
  const positive = countHits(text, POSITIVE_WORDS);
  if (negative > positive) return "negative";
  if (positive > negative) return "positive";
  return "neutral";
}

/**
 * Confidence from the number of keyword hits. Flat steps rather than a formula,
 * because the only thing that matters is that 0 hits reads as "I don't know"
 * (0.30, below the gate's 0.55 floor) and 2+ hits reads as confident.
 */
function confidenceFromHits(hits: number): number {
  if (hits === 0) return 0.3;
  if (hits === 1) return 0.7;
  if (hits === 2) return 0.8;
  return 0.88;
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
      const used: { id: string; title: string; sentence: string }[] = [];

      for (const chunk of input.chunks) {
        const sentence = bestSentence(chunk.content, chunk.matchedTerms);
        if (sentence) {
          used.push({
            id: chunk.id,
            title: chunk.documentTitle,
            sentence,
          });
        }
      }

      const greeting = `Hi ${firstName(input.customerName)},`;
      const signoff = "Hope that helps — just reply here if anything is unclear.\n\nBrewhaus Coffee Co. Support";

      if (used.length === 0) {
        // Nothing retrieved means nothing to say. The honest draft says so
        // rather than inventing a policy; the gate will also flag this thread.
        return draftSchema.parse({
          reply: `${greeting}\n\nThanks for getting in touch. I could not find anything in our help centre that answers this, so I am passing it to a colleague who can give you a proper answer.\n\nBrewhaus Coffee Co. Support`,
          citedChunkIds: [],
          confidence: 0.2,
        });
      }

      const body = used.map((entry) => entry.sentence).join(" ");

      const reply = [
        greeting,
        "",
        "Thanks for getting in touch — here is what our policy says:",
        "",
        body,
        "",
        signoff,
      ].join("\n");

      return draftSchema.parse({
        reply,
        citedChunkIds: used.map((entry) => entry.id),
        confidence: Math.min(0.9, 0.5 + 0.13 * used.length),
      });
    },
  };
}
