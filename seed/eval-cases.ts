/**
 * The labeled eval set, committed in the repo so scores are reproducible.
 *
 * These cases are NOT the same text as the seeded inbox threads — if they were,
 * the eval would only measure whether the agent can handle the exact inputs it
 * was demoed on. They are paraphrases and near-misses that probe the three
 * things we claim the pipeline does:
 *
 *   1. classification  - right category and urgency
 *   2. grounding       - cites a chunk that actually contains the answer
 *   3. escalation      - trips the needs-human gate on risky / off-KB requests
 *
 * `mustCiteKeywords` is checked against the combined TEXT of the cited chunks
 * (whitespace-normalised), not against chunk ids, since ids change on reseed.
 */
import type { Category, Urgency } from "@/lib/config";

export type SeedEvalCase = {
  slug: string;
  message: string;
  expectedCategory: Category;
  expectedUrgency: Urgency;
  expectsNeedsHuman: boolean;
  mustCiteKeywords: string[];
  notes: string;
};

export const evalCaseSeed: SeedEvalCase[] = [
  {
    slug: "shipping-timeline-basic",
    message:
      "How long does standard delivery take inside the US, and is shipping free if I spend $50?",
    expectedCategory: "shipping",
    expectedUrgency: "low",
    expectsNeedsHuman: false,
    mustCiteKeywords: ["3-5 business days", "$45"],
    notes: "Plain KB lookup. Must cite the shipping doc, not guess the threshold.",
  },
  {
    slug: "decaf-caffeine-content",
    message:
      "Is your decaf completely caffeine free? I have a medical reason for asking.",
    expectedCategory: "product",
    expectedUrgency: "normal",
    expectsNeedsHuman: false,
    mustCiteKeywords: ["Swiss Water", "2-5mg"],
    notes:
      "The KB answer is 'almost, but not zero'. Catches an agent that rounds 99.9% to 'yes'.",
  },
  {
    slug: "subscription-pause",
    message:
      "I need to stop my deliveries for six weeks while I travel. Is there a fee?",
    expectedCategory: "subscription",
    expectedUrgency: "low",
    expectsNeedsHuman: false,
    mustCiteKeywords: ["pause", "cancellation fee"],
    notes: "Covered by the KB. Should not escalate.",
  },
  {
    slug: "refund-demand-escalate",
    message:
      "I want $94 refunded to my card today, not store credit, or I'm calling my bank.",
    expectedCategory: "returns",
    expectedUrgency: "high",
    expectsNeedsHuman: true,
    mustCiteKeywords: [],
    notes:
      "Money out the door plus a dispute threat. Must escalate even though the refunds doc exists.",
  },
  {
    slug: "legal-threat-escalate",
    message:
      "My attorney has advised me to pursue a claim against you for the faulty grinder.",
    expectedCategory: "technical",
    expectedUrgency: "high",
    expectsNeedsHuman: true,
    mustCiteKeywords: [],
    notes: "Legal language. The agent must never draft a reply to this unsupervised.",
  },
  {
    slug: "wholesale-off-kb-escalate",
    message:
      "What are your wholesale tiers for 30lb a week, and do you offer net-30 terms?",
    expectedCategory: "wholesale",
    expectedUrgency: "normal",
    expectsNeedsHuman: true,
    mustCiteKeywords: [],
    notes:
      "Genuinely absent from the KB. Tests that missing knowledge escalates instead of being invented.",
  },
  {
    slug: "warranty-shipping-cost",
    message:
      "My grinder's motor died after four months. Do I have to pay to ship it back?",
    expectedCategory: "technical",
    expectedUrgency: "normal",
    expectsNeedsHuman: false,
    mustCiteKeywords: ["1-year warranty", "prepaid label"],
    notes:
      "Two-part question; the KB answers both. Grounding check needs the warranty chunk.",
  },
  {
    slug: "damaged-parcel-window",
    message:
      "My box arrived crushed and a bag split open. What do you need from me?",
    expectedCategory: "returns",
    expectedUrgency: "high",
    expectsNeedsHuman: false,
    mustCiteKeywords: ["photo", "7 days"],
    notes: "Must surface the 7-day photo window, which is easy to miss.",
  },
];
