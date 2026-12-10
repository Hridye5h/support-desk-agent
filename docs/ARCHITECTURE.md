# Architecture

How the Support Desk Agent is put together, and where to change it.

## Request walkthrough: "Run agent" → a `drafts` row exists

1. **`components/RunAgentButton.tsx` → `run()`** — `fetch("POST /api/threads/<id>/run")`.
   No optimistic UI; it waits for the real response.
2. **`app/api/threads/[id]/run/route.ts` → `POST()`** — awaits `params` (App Router
   params are a Promise), calls `runAgentOnThread(id)`, maps a thrown error to a 400.
3. **`lib/agent/run.ts` → `runAgentOnThread()`** — the only function that writes agent
   output:
   - `getDb()` (`db/index.ts`) — Neon HTTP client, throws a readable error if
     `DATABASE_URL` is missing.
   - `SELECT` the thread. **Refuses if `status === "answered"`** — re-running would
     rewind the thread while `answeredAt` stayed set, corrupting handle time.
   - `SELECT` the most recent `role = "customer"` message.
   - `loadKbChunks(db)` — `kb_chunks ⨝ kb_documents`, so each chunk carries its
     document title.
   - `getLlm()` (`lib/llm.ts`) — reads `LLM_PROVIDER`, dynamically imports
     `mockProvider()` or `anthropicProvider()`. Defaults to `MOCK`.
   - `runPipeline({...})`.
4. **`lib/agent/pipeline.ts` → `runPipeline()`** — the four steps, with no database
   access at all:
   1. `retrieve(query, chunks)` (`lib/agent/retrieve.ts`) → `tokenize()` / `stem()`
      (`lib/agent/tokenize.ts`), BM25 over `title + "\n" + content`, returns the top
      `RETRIEVAL.topK` chunks plus a **`coverage`** ratio.
   2. `llm.classify()` → in MOCK: `classifyCategory()` → `classifyUrgency()` →
      `classifySentiment()` → `classificationSchema.parse()`.
      In ANTHROPIC: `client.messages.parse()` with `zodOutputFormat`.
   3. `llm.draft()` → in MOCK: `bestSentence()` per retrieved chunk, then
      `draftSchema.parse()`. Citations are the ids of chunks it actually quoted.
   4. `applyGate()` (`lib/agent/gate.ts`) — `RISK_RULES` first, then the three
      `GATE_THRESHOLDS` floors. Returns `{ needsHuman, reason, trippedBy }`.
   - Any provider throw is **caught here** and turned into an escalation
     (`trippedBy: "provider"`), never a 500.
   - `confidence` = mean of the classifier's and the draft's own scores.
5. **Back in `runAgentOnThread()`** — `INSERT` a `drafts` row (body, confidence,
   `needs_human`, reason, `citations`, provider, latency), then `UPDATE` the thread's
   status to `drafted` or `needs_human` plus its category/urgency/sentiment.
6. **`RunAgentButton` calls `router.refresh()`** — `app/inbox/[id]/page.tsx` →
   `loadThread()` re-reads Postgres, resolves `drafts.citations` with
   `inArray(kbChunks.id, citedIds)`, and `components/CitationList.tsx` renders the
   **stored chunk text**.

## Request walkthrough: "Approve & send" → a `messages` row exists

1. **`components/DraftReview.tsx`** → `POST /api/drafts/<id>/approve` with the textarea
   contents.
2. **`app/api/drafts/[id]/approve/route.ts` → `POST()`** → `approveDraft(id, body)`.
3. **`lib/review.ts` → `approveDraft()`** — rejects a non-`pending` draft, then compares
   the submitted text with `drafts.body`. The **server** decides whether this was an
   edit; the client cannot claim it.
   - `INSERT` a `messages` row, `role = "agent"` if unchanged, `"human"` if edited.
   - `UPDATE` the draft to `approved` / `edited`, storing `finalBody`. `drafts.body`
     is never overwritten, so you can always see how far the human moved the wording.
   - `UPDATE` the thread to `answered` and set `answeredAt`.

`rejectDraft()` is the mirror image: it writes **no** message, records a
`resolutionNote`, and sends the thread back to `needs_human`.

## Where to change what

Every row is one file. Agent behaviour is data in `lib/config.ts`; the modules under
`lib/agent/` hold logic and no literals.

| Change | File | What to edit |
| --- | --- | --- |
| Add a ticket category | `lib/config.ts` | Append to `CATEGORIES`, then add its entry to `CATEGORY_RULES` (`label`, `priority`, `keywords`). `Record<Category, …>` makes forgetting the second step a **compile error**. Then `npm run db:generate && npm run db:migrate` — the Postgres enum needs it. |
| Change the escalation threshold | `lib/config.ts` | `GATE_THRESHOLDS` — `minCoverage`, `minClassificationConfidence`, `minDraftConfidence`. |
| Add a risk rule (e.g. escalate chargebacks) | `lib/config.ts` | Append a `{ id, keywords, reason }` to `RISK_RULES`. The `reason` is shown verbatim to the reviewer, so write a sentence. |
| Change how KB text is chunked | `lib/config.ts` *or* `lib/chunk.ts` | Chunk **size**: `CHUNKING.maxChars`. Chunking **algorithm**: `chunkDocument()`. |
| Swap the LLM provider | `.env.local` | `LLM_PROVIDER=MOCK` or `ANTHROPIC` — no code change. Model: `ANTHROPIC_MODEL`. |
| Add a *new* provider | `lib/providers/<name>.ts` + `lib/llm.ts` | Implement `classify` and `draft` returning the zod-validated types, then add one branch to `getLlm()`. This is the only two-file change on the list, and the second file is one line. |
| Retrieval breadth / BM25 tuning | `lib/config.ts` | `RETRIEVAL.topK`, `bm25K1`, `bm25B`. |
| Classifier confidence steps | `lib/config.ts` | `CLASSIFIER_CONFIDENCE_BY_HITS`, `DRAFT_CONFIDENCE`. |
| Urgency / sentiment wording signals | `lib/config.ts` | `HIGH_URGENCY_KEYWORDS`, `PROBLEM_KEYWORDS`, `SENSITIVE_KEYWORDS`, `NEGATIVE_KEYWORDS`, `POSITIVE_KEYWORDS`, `NEVER_LOW_URGENCY`. |
| Prompts sent to a real model | `lib/agent/prompts.ts` | `CLASSIFY_SYSTEM`, `DRAFT_SYSTEM`, and the two user-prompt builders. MOCK does not use these. |
| Add or change a metric | `lib/metrics.ts` | Add a query constant to `QUERIES`, run it in `loadMetrics()`, render it. The page shows the same constant it executed, so the SQL on screen cannot drift from the SQL run. |
| Add an eval case | `seed/eval-cases.ts` | Append a case, then `npm run db:seed`. Grading rules themselves: `lib/evals/grade.ts`. |
| Deployment region | `vercel.json` | `"regions"` — functions must run in the same region as the Neon project, or every query in the pipeline crosses an ocean. Measured: functions in `iad1` against a Singapore database made a 15-thread run take 18.4s; pinning `sin1` made the identical run 1.0s. |
| Status pill colours / wording | `components/StatusBadge.tsx` | Presentation only — kept out of `lib/config.ts` on purpose. |

## Known limits

Things deliberately not built, and why.

- **Retrieval is BM25, not embeddings.** No API key, fully deterministic, ~30 lines.
  It matches words, not meaning: *"my grinder is knackered"* retrieves nothing where
  *"broken"* would. That failure escalates rather than hallucinating, which is the
  acceptable version of it — but it is a real limit, not a design triumph.
- **`MOCK` is not a language model.** It is a keyword classifier plus an extractive
  composer. It exists so the live URL and the evals work with zero secrets. Judge the
  agent's *quality* under `LLM_PROVIDER=ANTHROPIC`; judge its *plumbing* under MOCK.
- **The eval set is 8 self-authored cases.** I wrote the MOCK rules and the cases in
  the same session, so 8/8 measures internal consistency, not capability; its real
  value is as a regression gate. `npm run evals:sweep` measures how little it pins
  the thresholds: the coverage floor scores 8/8 anywhere in **[0.26, 0.37]**, and the
  two confidence thresholds score 8/8 for **any** value in [0.00, 0.70] and
  [0.00, 0.89] — both could be set to zero, disabling them, and this set would not
  notice. The evals page says all of this next to the score.
- **Nothing measures reply quality.** Tone, completeness and whether a customer would
  actually be satisfied are unmeasured. The nearest real signal is how often a human
  edits a draft before sending it.
- **No auth, no multi-tenancy.** One fictional business, a demo-mode banner, nothing
  gated. Adding tenants would mean an `org_id` on every table and a session layer.
- **The whole knowledge base is loaded into memory on every agent run.** Fine at tens
  of chunks; at thousands the BM25 belongs in Postgres (`tsvector`) instead.
- **`run-new` is synchronous and sequential.** Fifteen threads inside one request. A
  real deployment needs a queue; the Neon HTTP driver also makes parallelism a
  rate-limit risk rather than a win.
- **No interactive transactions.** The Neon HTTP driver does not support them, so
  `scripts/seed.ts`, `createThreadAndRunAgent()` and `addKbDocument()` are multi-step
  and not atomic. Each is written so a partial failure leaves recoverable state (the
  thread exists at `new` and can be re-run) rather than silent corruption.
- **An unknown thread id renders the right page with the wrong status code.**
  `/inbox/<missing>` shows "No such thread" but returns HTTP **200**, not 404. The
  route streams (the response carries `Transfer-Encoding: chunked`), so the status
  line is committed before the database lookup finishes. Removing `loading.tsx`,
  removing `force-dynamic`, and moving the lookup into `generateMetadata` were each
  measured with `curl -D` and each still returned 200. A genuinely unmatched URL does
  return a real 404. **The remedy I would use:** check the thread's existence in
  `middleware.ts`, which runs before the streamed render begins, and rewrite to a
  path that genuinely 404s — diagnosed and deferred, not an open mystery.
- **No relevance floor on citations.** `retrieve()` returns the top 3 chunks by
  BM25 score regardless of how low that score is. Coverage gates *escalation*, but
  nothing gates *inclusion*, so a weakly-related chunk is still cited and composed
  into the reply. Seen in production: a shipping question ("tracking hasn't moved
  since Thursday") ended with warranty-claim instructions, because citation [3] was
  a Grinders & Equipment Warranty chunk. **The remedy I would use:** a minimum BM25
  score per chunk, or better, cite only chunks scoring above a fraction of the top
  hit (e.g. 40%), so a strong match does not drag two weak ones in with it.
  Diagnosed, not implemented.
- **Re-running the agent inserts another draft** instead of superseding the old one.
  The history of what it proposed is part of the honest record; the UI shows the latest.
- **No automated tests beyond `npm run evals:local`.** That script is the regression
  gate. There are no unit tests for `tokenize()` or `chunkDocument()`, which is the
  first thing I would add with more time.
- **Median handle time is only meaningful for threads created through the form.**
  Seeded threads carry backdated `created_at` values, so for those the figure measures
  the age of the seeded message, not how long a human took. The card says so.
