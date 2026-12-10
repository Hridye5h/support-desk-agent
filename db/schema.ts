/**
 * Database schema (Drizzle ORM, Postgres/Neon).
 *
 * Eight tables, grouped in four areas:
 *   knowledge base -> kb_documents, kb_chunks
 *   inbox          -> threads, messages
 *   agent output   -> drafts
 *   measurement    -> eval_cases, eval_runs, eval_results
 *
 * The classification vocabulary lives in Postgres enums rather than free-text
 * columns, so the database rejects a category the model invents. That keeps the
 * metrics page honest: it can never be skewed by a hallucinated label.
 */
import {
  pgTable,
  pgEnum,
  text,
  integer,
  real,
  boolean,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import {
  CATEGORIES,
  URGENCIES,
  SENTIMENTS,
  THREAD_STATUSES,
  DRAFT_STATUSES,
  MESSAGE_ROLES,
} from "../lib/config";

/* ------------------------------------------------------------------ enums */

// The enum VALUES live in lib/config.ts; these lines only give them Postgres
// names. Changing a value here is a migration, which is the point of keeping
// the vocabulary in one place.
export const categoryEnum = pgEnum("category", CATEGORIES);
export const urgencyEnum = pgEnum("urgency", URGENCIES);
export const sentimentEnum = pgEnum("sentiment", SENTIMENTS);
export const threadStatusEnum = pgEnum("thread_status", THREAD_STATUSES);
export const draftStatusEnum = pgEnum("draft_status", DRAFT_STATUSES);
export const messageRoleEnum = pgEnum("message_role", MESSAGE_ROLES);

/* ----------------------------------------------------------- knowledge base */

export const kbDocuments = pgTable("kb_documents", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  /** "seed" | "paste" | "upload" — where this document came from. */
  source: text("source").notNull().default("paste"),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const kbChunks = pgTable(
  "kb_chunks",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => kbDocuments.id, { onDelete: "cascade" }),
    /** 0-based position of this chunk inside its document. */
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("kb_chunks_document_id_idx").on(t.documentId)],
);

/* -------------------------------------------------------------------- inbox */

export const threads = pgTable(
  "threads",
  {
    id: text("id").primaryKey(),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    subject: text("subject").notNull(),
    status: threadStatusEnum("status").notNull().default("new"),
    // Null until the agent has classified the thread. Nullable on purpose:
    // an unclassified thread must be distinguishable from an "other" one.
    category: categoryEnum("category"),
    urgency: urgencyEnum("urgency"),
    sentiment: sentimentEnum("sentiment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    /** Set when a reply is approved. createdAt -> answeredAt is handle time. */
    answeredAt: timestamp("answered_at", { withTimezone: true }),
  },
  (t) => [
    index("threads_status_idx").on(t.status),
    index("threads_created_at_idx").on(t.createdAt),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("messages_thread_id_idx").on(t.threadId)],
);

/* ------------------------------------------------------------- agent output */

export const drafts = pgTable(
  "drafts",
  {
    id: text("id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => threads.id, { onDelete: "cascade" }),
    /** The customer message this draft answers. */
    messageId: text("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    /** 0..1 self-reported confidence; drives the needs-human gate. */
    confidence: real("confidence").notNull(),
    needsHuman: boolean("needs_human").notNull().default(false),
    /** Plain-English reason the gate tripped, shown in the review UI. */
    needsHumanReason: text("needs_human_reason"),
    /** kb_chunks.id values the draft actually used, in citation order. */
    citations: jsonb("citations").$type<string[]>().notNull().default([]),
    status: draftStatusEnum("status").notNull().default("pending"),
    /** The text a human approved or rewrote. Null while pending/rejected. */
    finalBody: text("final_body"),
    /**
     * Why a human rejected the draft, or that they edited it before sending.
     * Kept separate from needsHumanReason so the gate's own reason is never
     * overwritten — both are part of the record of what happened.
     */
    resolutionNote: text("resolution_note"),
    /** Which lib/llm.ts provider produced this: "MOCK" or "ANTHROPIC". */
    provider: text("provider").notNull(),
    latencyMs: integer("latency_ms"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [index("drafts_thread_id_idx").on(t.threadId)],
);

/* -------------------------------------------------------------- measurement */

/** The labeled test set. Committed in seed/eval-cases.ts, loaded by the seed. */
export const evalCases = pgTable(
  "eval_cases",
  {
    id: text("id").primaryKey(),
    /** Stable human-readable key, so a case keeps its identity across reseeds. */
    slug: text("slug").notNull(),
    message: text("message").notNull(),
    expectedCategory: categoryEnum("expected_category").notNull(),
    expectedUrgency: urgencyEnum("expected_urgency").notNull(),
    /** Whether the confidence gate is supposed to escalate this one. */
    expectsNeedsHuman: boolean("expects_needs_human").notNull().default(false),
    /**
     * Grounding check: every keyword here must appear somewhere in the text of
     * the chunks the draft cited. Keywords rather than chunk ids, because chunk
     * ids are regenerated on every reseed. Matching normalises whitespace.
     */
    mustCiteKeywords: jsonb("must_cite_keywords")
      .$type<string[]>()
      .notNull()
      .default([]),
    notes: text("notes"),
  },
  (t) => [uniqueIndex("eval_cases_slug_idx").on(t.slug)],
);

/** One row per press of "Run evals" — the run header with aggregate scores. */
export const evalRuns = pgTable("eval_runs", {
  id: text("id").primaryKey(),
  provider: text("provider").notNull(),
  totalCases: integer("total_cases").notNull(),
  classificationPassed: integer("classification_passed").notNull(),
  groundingPassed: integer("grounding_passed").notNull(),
  escalationPassed: integer("escalation_passed").notNull(),
  durationMs: integer("duration_ms").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * One row per case per run. The brief listed only eval_runs, but aggregate
 * scores alone cannot show *which* case failed and why, which is the whole
 * point of an evals page — so the run header and the per-case detail are split.
 */
export const evalResults = pgTable(
  "eval_results",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => evalRuns.id, { onDelete: "cascade" }),
    caseId: text("case_id")
      .notNull()
      .references(() => evalCases.id, { onDelete: "cascade" }),
    predictedCategory: categoryEnum("predicted_category"),
    predictedUrgency: urgencyEnum("predicted_urgency"),
    predictedNeedsHuman: boolean("predicted_needs_human"),
    citedChunkIds: jsonb("cited_chunk_ids").$type<string[]>().notNull().default([]),
    classificationPass: boolean("classification_pass").notNull(),
    groundingPass: boolean("grounding_pass").notNull(),
    escalationPass: boolean("escalation_pass").notNull(),
    /** Why it failed, in words, so the scoreboard is debuggable. */
    detail: text("detail"),

    /*
     * The five columns below exist so a failing case is diagnosable from the
     * evals page alone, without re-running anything locally. A score with no
     * way to inspect the failure is just a number.
     */

    /** What the agent actually wrote, verbatim. */
    draftBody: text("draft_body"),
    /** Share of the question's terms found in the KB — the gate's coverage signal. */
    coverage: real("coverage"),
    /** The pipeline's blended confidence for this case. */
    confidence: real("confidence"),
    /** Required keywords that were NOT in the cited text. [] on a grounding pass. */
    missingKeywords: jsonb("missing_keywords").$type<string[]>().notNull().default([]),
    /** The gate's own reason when it held the case for a human. */
    gateReason: text("gate_reason"),
  },
  (t) => [index("eval_results_run_id_idx").on(t.runId)],
);
