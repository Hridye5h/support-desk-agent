/**
 * Every tunable knob in the agent, in one file.
 *
 * The rule this file exists to enforce: changing the agent's *behaviour* should
 * never mean hunting through five modules. Categories, keyword rules, gate
 * thresholds, risk rules, retrieval parameters and chunk size all live here.
 * The code that consumes them (lib/agent/*, lib/providers/*) holds the logic
 * and no literals.
 *
 * It also holds the taxonomy types, because the Postgres enums in db/schema.ts
 * are generated from these same arrays. This file imports nothing at all, which
 * is what keeps db/ and lib/ free of an import cycle.
 *
 * See docs/ARCHITECTURE.md -> "Where to change what".
 */

/* ---------------------------------------------------------------- taxonomy */

/**
 * The category vocabulary. This array's ORDER is the Postgres enum's order, so
 * reordering it is a migration — add new values at the end. Matching priority
 * is set separately in CATEGORY_RULES, so it does not depend on this order.
 */
export const CATEGORIES = [
  "shipping",
  "returns",
  "billing",
  "subscription",
  "product",
  "technical",
  "wholesale",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const URGENCIES = ["low", "normal", "high"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const SENTIMENTS = ["positive", "neutral", "negative"] as const;
export type Sentiment = (typeof SENTIMENTS)[number];

export const THREAD_STATUSES = [
  "new", // arrived, agent has not run yet
  "drafted", // agent produced a draft a human can approve
  "needs_human", // the confidence gate tripped, or a human rejected the draft
  "answered", // a reply was approved and stored
] as const;
export type ThreadStatus = (typeof THREAD_STATUSES)[number];

export const DRAFT_STATUSES = [
  "pending",
  "approved", // sent as the agent wrote it
  "edited", // a human rewrote it before sending
  "rejected",
] as const;
export type DraftStatus = (typeof DRAFT_STATUSES)[number];

export const MESSAGE_ROLES = ["customer", "agent", "human"] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

/* ------------------------------------------------------- category matching */

export type CategoryRule = {
  /** Shown in the UI. */
  label: string;
  /** Lower wins when two categories match the same number of keywords. */
  priority: number;
  /** Lowercased substrings the MOCK provider looks for. */
  keywords: string[];
};

/**
 * Typed as Record<Category, …>, so adding a value to CATEGORIES above and
 * forgetting its rule here is a compile error rather than a runtime surprise.
 *
 * Priority exists because a cafe asking about bulk delivery is a wholesale
 * lead, not a shipping question — the more specific category must win the tie.
 */
export const CATEGORY_RULES: Record<Category, CategoryRule> = {
  wholesale: {
    label: "Wholesale",
    priority: 1,
    keywords: [
      "wholesale", "bulk", "net-30", "net 30", "reseller", "distributor",
      "trade price", "our cafe", "our shop", "per week", "a week",
    ],
  },
  returns: {
    label: "Returns & refunds",
    priority: 2,
    keywords: [
      "refund", "return", "money back", "chargeback", "damaged", "crushed",
      "split open", "stale", "replacement", "send it back", "swap",
    ],
  },
  billing: {
    label: "Billing",
    priority: 3,
    keywords: [
      "charged", "charge", "double", "duplicate", "invoice", "payment",
      "discount code", "promo", "coupon", "declined", "receipt", "card ending",
    ],
  },
  subscription: {
    label: "Subscription",
    priority: 4,
    keywords: [
      "subscription", "subscribe", "pause", "skip", "resume", "deliveries",
      "every two weeks", "manage subscription",
    ],
  },
  shipping: {
    label: "Shipping",
    priority: 5,
    keywords: [
      "shipping", "tracking", "delivery", "deliver", "arrive", "customs",
      "courier", "parcel", "address", "dispatch", "where is my order",
    ],
  },
  technical: {
    label: "Equipment / technical",
    priority: 6,
    keywords: [
      "grinder", "burr", "motor", "warranty", "not working", "stopped working",
      "faulty", "defective", "broken", "kettle", "spinning", "died",
    ],
  },
  product: {
    label: "Product question",
    priority: 7,
    keywords: [
      "decaf", "caffeine", "roast", "allergen", "allergy", "beans", "grind",
      "moka", "espresso", "blend", "flavour", "flavor", "taste", "nut",
    ],
  },
  other: {
    label: "Other",
    priority: 99,
    // No keywords: "other" is what you get when nothing else matched.
    keywords: [],
  },
};

/* -------------------------------------------------- urgency and sentiment */

/** Any of these means a human should see it today. */
export const HIGH_URGENCY_KEYWORDS = [
  "attorney", "lawyer", "legal", "lawsuit", "chargeback", "dispute",
  "unacceptable", "urgent", "asap", "immediately", "today", "crushed",
  "damaged", "stopped working", "not working", "furious", "second time",
];

/** Something is wrong or money is at stake: not an emergency, not a browse. */
export const PROBLEM_KEYWORDS = [
  "broken", "faulty", "defective", "died", "dead", "missing", "lost", "wrong",
  "charged", "refund", "delay", "delayed", "stale", "split", "doesn't work",
  "hasn't", "never arrived",
];

/** Health and dietary questions are never "low" priority. */
export const SENSITIVE_KEYWORDS = [
  "medical", "doctor", "allergy", "allergic", "pregnant", "health", "asthma",
];

export const NEGATIVE_KEYWORDS = [
  "unacceptable", "furious", "angry", "disappointed", "ridiculous", "terrible",
  "awful", "attorney", "chargeback", "second time", "again", "still waiting",
  "worst", "frustrated",
];

export const POSITIVE_KEYWORDS = [
  "thanks", "thank you", "love", "great", "appreciate", "happy", "excited",
  "brilliant", "lovely", "gift",
];

/** Categories that are never classified "low" urgency, whatever the wording. */
export const NEVER_LOW_URGENCY: readonly Category[] = ["wholesale"];

/**
 * MOCK classifier confidence, indexed by number of keyword hits (3+ uses the
 * last entry). Flat steps rather than a formula: all that matters is that zero
 * hits reads as "I don't know" and lands below the gate's floor.
 */
export const CLASSIFIER_CONFIDENCE_BY_HITS = [0.3, 0.7, 0.8, 0.88];

/* ------------------------------------------------------------------- gate */

export const GATE_THRESHOLDS = {
  /** Below this share of the question's words found in the KB, we don't know. */
  minCoverage: 0.3,
  /** Below this, the classifier itself is unsure what kind of request this is. */
  minClassificationConfidence: 0.55,
  /** Below this, the draft is not actually grounded in anything. */
  minDraftConfidence: 0.45,
} as const;

export type RiskRule = {
  id: string;
  keywords: string[];
  /** Shown verbatim to the reviewer, so write it as a sentence. */
  reason: string;
};

/**
 * Requests a human must handle regardless of how confident the agent is.
 * Policy, not capability: even a perfect draft about a refund is a decision
 * about the company's money, which an agent does not get to make.
 *
 * To escalate a new kind of request, add a rule here. Nothing else changes.
 */
export const RISK_RULES: RiskRule[] = [
  {
    id: "money-out",
    keywords: [
      "refund", "money back", "chargeback", "charge back", "reimburse",
      "dispute the charge", "my bank", "store credit",
    ],
    reason:
      "The customer is asking for money back. Refunds are a human decision, so the agent never sends these.",
  },
  {
    id: "legal",
    keywords: [
      "attorney", "lawyer", "solicitor", "legal action", "legal notice",
      "formal notice", "lawsuit", "sue you", "small claims", "litigation",
    ],
    reason:
      "The message uses legal language. Anything that could become a legal matter goes to a human.",
  },
];

/* -------------------------------------------------------------- retrieval */

export const RETRIEVAL = {
  /** How many chunks the draft step is allowed to see. */
  topK: 3,
  /** BM25: how fast term frequency saturates. */
  bm25K1: 1.5,
  /** BM25: how strongly long chunks are penalised. */
  bm25B: 0.75,
} as const;

/* --------------------------------------------------------------- chunking */

export const CHUNKING = {
  /**
   * Maximum characters per retrieval chunk. Lower means more precise citations
   * and more chunks; higher means each citation carries more context. 380 was
   * chosen by measuring: at 700 each seeded document collapsed into 2 chunks
   * and retrieval had almost nothing to discriminate between.
   */
  maxChars: 380,
} as const;

/* --------------------------------------------------------------- providers */

export const PROVIDER_NAMES = ["MOCK", "ANTHROPIC"] as const;
export type ProviderName = (typeof PROVIDER_NAMES)[number];

/** Used when LLM_PROVIDER is unset or unrecognised, so nothing spends money by accident. */
export const DEFAULT_PROVIDER: ProviderName = "MOCK";

/** Overridable at runtime with ANTHROPIC_MODEL. */
export const ANTHROPIC_DEFAULT_MODEL = "claude-opus-5-5";

/**
 * How the MOCK provider scores its own draft: a floor plus a step per chunk it
 * managed to quote, capped. `ungrounded` is what it reports when it quoted
 * nothing, and sits below GATE_THRESHOLDS.minDraftConfidence on purpose.
 */
export const DRAFT_CONFIDENCE = {
  base: 0.5,
  perCitedChunk: 0.13,
  max: 0.9,
  ungrounded: 0.2,
} as const;
