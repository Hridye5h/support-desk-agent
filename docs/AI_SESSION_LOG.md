# AI Session Log — Support Desk Agent

This file is an **append-only** record of the entire AI-assisted build. Every user prompt is
recorded verbatim, followed by what was done, which files were touched, and the decisions and
tradeoffs made. Nothing in this file is ever rewritten or deleted — later corrections are
appended as new entries.

- **Model / tool:** Claude Opus 5 via Claude Code (desktop app)
- **Build date:** 2026-12-10
- **Repo:** Support Desk Agent — AI agent for a small business's customer inbox

---

## Entry #1 — Project brief, build plan, and scaffold

**Timestamp:** 2026-12-10

### My prompt (verbatim)

```text
You are my engineering partner for a time-boxed internship assignment. Read all of this before replying.

## CONTEXT
I'm applying to Emergent's 2027 Software Engineer Internship. The assignment: build a web app that works end to end. Submission is due TODAY, so we optimize for "really works and is deployed" over "feature-rich".

Mandatory deliverables:
1. Live URL (deployed, opens with no sign-in required to see the demo)
2. Public GitHub repo
3. Full AI session history (the transcript of this entire build)
4. Optional: 2-3 min demo video, and my top 3 achievements with links

How they judge it, in their words: "an app that really works, code you can explain line by line, and an honest record of how you built it." There is a live demo interview where an engineer will ask me to explain the code and CHANGE IT LIVE in front of them.

## NON-NEGOTIABLE RULES FOR YOU
1. **Transcript logging.** The very first file you create is `docs/AI_SESSION_LOG.md`. After every single one of my prompts, append a new section: my prompt verbatim, what you did, files touched, and any decision/tradeoff you made. Never rewrite history in that file — append only. This is a graded deliverable.
2. **No code I can't explain.** Prefer boring, readable code over clever abstractions. No unexplained magic, no giant generated blobs. If you use a non-obvious pattern, add a one-line comment saying why.
3. **No fake features.** Every button in the UI does a real thing. If something isn't built, it isn't in the UI. No mocked screenshots, no placeholder "coming soon".
4. **Commit honestly and often.** Small, meaningful commits with real messages. The git history is part of the "honest record".
5. **Ship early.** We get a deployed live URL working with a near-empty app BEFORE building features, so deployment is never the thing that kills us at the deadline.
6. **Ask me at most 3 questions**, and only if you're genuinely blocked. Otherwise pick a sensible default, state the assumption in one line, and keep moving.
7. End every reply with the exact terminal commands I should run (PowerShell on Windows 11), in separate code blocks, and tell me what output means success.

## WHAT WE'RE BUILDING
**"Support Desk Agent" — an AI agent that handles a small business's customer inbox.**

Core loop (this is the whole product, keep scope exactly here):
- A business uploads/pastes its knowledge base (FAQ text, policies, product info).
- Incoming customer messages land in an inbox (seeded demo data + a "new message" form so a live demo always works).
- An agent pipeline runs per message: classify (category + urgency + sentiment) -> retrieve relevant knowledge-base chunks -> draft a grounded reply with citations to the chunks it used -> flag "needs human" when confidence is low or the request is risky (refunds, legal, anything not covered by the KB).
- A human reviews: approve, edit, or reject the draft. Approved replies are stored and the thread updates.
- A metrics page: volume by category, % auto-draftable, % escalated, median handle time.
- An **evals page**: a small labeled test set committed in the repo, a "run evals" button, and a scoreboard of classification accuracy + grounding/citation checks over time. This is the part most candidates won't have — it proves the agent is measured, not vibes.

Why this one: it's agentic (tool use + retrieval + a confidence gate), it has a human-in-the-loop safety story, and it's measurable.

## STACK (unless you have a strong reason otherwise — say so in one line if you do)
- Next.js (App Router) + TypeScript + Tailwind, deployed on Vercel
- Postgres on Neon (free tier) with Drizzle ORM + checked-in migrations and a seed script
- LLM access behind ONE adapter module (`lib/llm.ts`) with a provider-agnostic interface, plus a deterministic `MOCK` mode that returns fixed responses. Mock mode must make the whole app and the evals runnable with zero API keys — this keeps the live URL working for a grader and keeps evals reproducible.
- No auth. A demo-mode banner instead. Nothing gated behind sign-in.

## YOUR TASK RIGHT NOW (step 1 only — do not start building features)
1. Give me a short build plan: the phases, and what "done" means for each. Be realistic about what fits in one day.
2. Create the repo scaffold: Next.js + TS + Tailwind, `docs/AI_SESSION_LOG.md` (with this prompt as entry #1), a real `README.md` skeleton, `.env.example`, and `.gitignore`.
3. Define the data model (threads, messages, kb_documents, kb_chunks, drafts, eval_runs, eval_cases) as Drizzle schema + migration, and write the seed script with ~15 realistic customer messages for a fictional small business and a matching FAQ knowledge base.
4. Build the app shell only: layout, nav (Inbox / Knowledge / Metrics / Evals), and an Inbox page that lists seeded threads from the database. Nothing else.
5. Give me the exact commands to: install, create the Neon DB, run migrations, seed, run locally, create the GitHub repo and push, and deploy to Vercel.

Confirm you've understood by leading with a 3-line summary of the goal, then go.
```

### What I did

Phase 0 of the build plan: repo scaffold, data model, and app shell only. No agent pipeline,
no LLM calls, no evals logic yet — those are later phases.

1. **Toolchain check.** Node v24.16.0, npm 11.13.0, git 2.56.1, gh 2.93.0. Vercel CLI is not
   installed globally, so deploys go through `npx vercel`.
2. **Git repo** initialized in `D:\emergent` on branch `main`.
3. **This log file** created first, as instructed, with the brief above as entry #1.
4. **Hand-written Next.js scaffold** (see tradeoffs) with TypeScript and Tailwind v4.
5. **Drizzle schema** for 8 tables + 6 Postgres enums, and a checked-in SQL migration generated
   by `drizzle-kit generate`.
6. **Seed script** with a fictional business (Brewhaus Coffee Co.), 6 FAQ/policy documents that
   get deterministically chunked, 15 realistic customer messages, and 6 labeled eval cases.
7. **App shell**: root layout with demo-mode banner and nav, and an Inbox page that reads real
   rows out of Postgres.

### Files touched

| File | Why |
| --- | --- |
| `docs/AI_SESSION_LOG.md` | This log (graded deliverable, created first). |
| `README.md` | Skeleton: what it is, architecture, how to run, status per phase. |
| `.gitignore` | Ignore `node_modules`, `.next`, `.env*`, Vercel/TS caches. |
| `.env.example` | `DATABASE_URL`, `LLM_PROVIDER`, optional API keys. |
| `package.json` | Deps + scripts (`dev`, `build`, `db:generate`, `db:migrate`, `db:seed`). |
| `tsconfig.json` | Strict TS, `@/*` path alias. |
| `next.config.ts` | Minimal — no custom config needed yet. |
| `postcss.config.mjs` | Tailwind v4 PostCSS plugin. |
| `app/globals.css` | Tailwind import + the few design tokens we use. |
| `app/layout.tsx` | Shell: demo banner, nav, page container. |
| `app/page.tsx` | `/` redirects to `/inbox`. |
| `app/inbox/page.tsx` | Lists seeded threads from the DB (real query, no mock data). |
| `app/knowledge/page.tsx`, `app/metrics/page.tsx`, `app/evals/page.tsx` | Routes exist so nav works; each states plainly which phase builds it. |
| `components/Nav.tsx` | Nav links with active-route highlighting. |
| `components/DbErrorNotice.tsx` | Honest error state when `DATABASE_URL` is missing/unreachable. |
| `db/schema.ts` | Drizzle schema: enums + 8 tables. |
| `db/index.ts` | Neon HTTP driver + Drizzle client. |
| `drizzle.config.ts` | drizzle-kit config (migrations to `drizzle/`). |
| `drizzle/0000_*.sql` + `drizzle/meta/*` | Checked-in migration. |
| `lib/chunk.ts` | Deterministic KB chunker (shared by seed and, later, the Knowledge page). |
| `scripts/seed.ts` | Seeds KB docs/chunks, 15 threads + messages, 6 eval cases. |
| `scripts/migrate.ts` | Applies checked-in migrations to Neon. |
| `seed/brewhaus-kb.ts`, `seed/brewhaus-threads.ts`, `seed/eval-cases.ts` | The demo data, kept as plain data files separate from the seeding logic. |

### Decisions and tradeoffs

- **Hand-wrote the scaffold instead of `create-next-app`.** The generator drops in boilerplate
  (fonts, SVG assets, demo page, ESLint flat config) that I'd have to defend line by line in the
  interview. Every file here is one I chose. Cost: I had to get the Tailwind v4 PostCSS wiring
  right by hand.
- **Tailwind v4, not v3.** v4 has no `tailwind.config.js` — config is `@theme` in CSS. Two fewer
  config files to explain. Cost: v3 tutorials don't apply.
- **Neon HTTP driver (`drizzle-orm/neon-http`), not node-postgres.** Vercel serverless functions
  can't hold a TCP connection pool across invocations; Neon's HTTP driver is one fetch per query
  and needs no pooling. Cost: no interactive transactions over HTTP (only `db.batch`), which the
  seed script works around by deleting and inserting in dependency order.
- **An 8th table the brief didn't list: `eval_results`.** `eval_runs` alone can only store
  aggregate scores, and the evals page needs to show *which* case failed and why. `eval_runs` is
  the run header, `eval_results` is one row per case per run.
- **Postgres enums for category/urgency/sentiment/status**, not free-text columns. The DB rejects
  a category the agent hallucinates, which means the classifier's output is validated at the
  storage layer and metrics can't be skewed by typo'd categories. Cost: adding a category later
  needs a migration.
- **Nav shows all four tabs now, but the three unbuilt pages say so explicitly.** Rule 3 says no
  placeholder "coming soon" — so these are not pretend features: there are no buttons, and each
  page names the phase that builds it. The alternative (add nav links as pages land) conflicted
  with the brief's explicit request for the four-tab nav in this step. Flagging the judgement call.
- **Missing `DATABASE_URL` is a visible, honest error**, not a silent fallback to hardcoded demo
  rows. A grader must never see fake data presented as real.
- **`id` columns are `text` with app-generated `nanoid`-style ids**, not serial integers — ids
  show up in URLs and citation payloads, and sequential integers in a demo invite guessing at
  row counts. Cost: one tiny helper, `newId()`.
- **Deferred to later phases on purpose:** `lib/llm.ts` and the whole agent pipeline (Phase 2),
  human review actions (Phase 3), KB upload (Phase 4), metrics aggregates (Phase 5), evals
  runner (Phase 6). Building the shell first keeps Phase 0 shippable.

### Build plan (phases, and what "done" means)

| Phase | Scope | "Done" means |
| --- | --- | --- |
| **0. Scaffold + ship** (~45 min) | This entry: repo, schema, migration, seed, app shell. **Deploy to Vercel immediately.** | Public GitHub repo exists; Vercel live URL loads the Inbox and lists 15 seeded threads from Neon. Deployment is proven before any feature work. |
| **1. LLM adapter** (~30 min) | `lib/llm.ts`: one provider-agnostic `complete()` interface, `MOCK` provider returning deterministic fixed responses, plus a real provider. | `LLM_PROVIDER=MOCK` works with zero API keys and returns identical output for identical input. Unit-checkable. |
| **2. Agent pipeline** (~60 min) | `lib/agent/`: classify → retrieve (keyword/BM25-ish over `kb_chunks`) → draft with citations → confidence gate (`needs_human` on low confidence or risky intent: refunds, legal, off-KB). Exposed as `POST /api/threads/[id]/run`. | Clicking "Run agent" on a seeded thread writes a real `drafts` row with a reply, cited chunk ids, a confidence score, and a needs-human flag with a stated reason. Works in MOCK. |
| **3. Human in the loop** (~45 min) | Thread detail page; approve / edit / reject; "new message" form that creates a thread and runs the pipeline. | Approving stores the reply as a `messages` row and moves the thread to `answered`; rejecting records it; editing saves the human's text. A live demo can type a brand-new message and watch it go end to end. |
| **4. Knowledge page** (~30 min) | Paste or upload KB text → chunk → store; list documents and chunks. | A KB document added through the UI is retrievable by the agent on the very next run, with its chunk ids appearing as citations. |
| **5. Metrics** (~30 min) | Real SQL aggregates: volume by category, % auto-draftable, % escalated, median handle time. | Numbers move when you approve or escalate a thread. No hardcoded figures. |
| **6. Evals** (~45 min) | Labeled cases committed in `seed/eval-cases.ts`; "Run evals" button; scoreboard of classification accuracy + grounding/citation checks; run history. | Pressing the button creates an `eval_runs` row with per-case `eval_results`, shows pass/fail per case, and the history table proves scores over time. Reproducible under MOCK. |
| **7. Polish + submit** (~30 min) | README architecture section, demo banner copy, final log entries, optional 2–3 min video. | README explains the pipeline and the tradeoffs; this log has an entry per prompt; live URL + repo links ready to submit. |

Realism note: phases 0–6 are roughly 4.5–5 hours of focused work. If time runs short, the cut
order is: Phase 7 video first, then Phase 4's file upload (keep paste-only). Phases 0–3 and 6 are
the ones that carry the submission, because they are what "really works" and "measured, not
vibes" are judged on.

### Verification (same prompt, after the first pass)

Ran `tsc --noEmit` (clean) and `next build` (clean, and it succeeds *without* a
`DATABASE_URL`, which is what proves the Vercel deploy cannot be blocked by the
database). Then wrote a throwaway script to check the seed data before trusting
it, which found two real defects:

1. **Chunks were too coarse.** At a 700-character cap each KB document collapsed
   into only 2 chunks — retrieval across a 12-chunk corpus would have had almost
   nothing to discriminate between, and citations would have pointed at half a
   policy document instead of a specific paragraph. Lowered the cap to 380
   characters: 6 documents now yield **20 chunks**, max 380 chars each, and no
   paragraph is ever split.
2. **One eval keyword was unmatchable.** The case `subscription-pause` required
   the cited text to contain `"no cancellation fee"`, but the KB wraps that
   phrase across a line break (`"There is no\ncancellation fee"`), so a literal
   substring match could never pass however good the agent was — a silently
   un-winnable eval case, which is worse than no case at all. Shortened the
   keyword to `"cancellation fee"` and defined the grounding check to normalise
   whitespace and to match against the **combined** text of all cited chunks,
   not a single chunk. That second part matters: `warranty-shipping-cost` needs
   `"1-year warranty"` and `"prepaid label"`, which legitimately live in two
   different chunks of the same document.

Re-ran the check: every eval keyword is now reachable in some chunk.

**Also touched in this entry** (not in the table above): `lib/types.ts` (TS unions
derived from the Postgres enums so they cannot drift), `lib/format.ts` (relative
time + truncation helpers), `components/NotBuiltYet.tsx`.

**Not done by me, because it needs your accounts:** creating the Neon database,
creating the GitHub repo, and the Vercel deploy. Commands for all three are at
the end of my reply for this prompt.

### Commits in this entry

```
docs: start append-only AI session log with the project brief and build plan
chore: scaffold Next.js 16 + TypeScript + Tailwind v4 by hand
feat(db): drizzle schema for 8 tables plus the initial migration
feat(db): seed script with the Brewhaus demo data
feat(ui): app shell, four-tab nav, and an Inbox page backed by Postgres
docs: README with architecture, data model and per-phase build status
fix(seed): smaller retrieval chunks and a reachable grounding keyword
```

---

## Entry #2 — LLM adapter (Phase 1) and the agent pipeline (Phase 2)

**Timestamp:** 2026-12-10

### My prompt (verbatim)

```text
Yes, start
```

(In reply to my closing question at the end of entry #1: *"Want me to start Phases 1–2
(the LLM adapter and the agent pipeline) now, in parallel, while you do the Neon and
Vercel setup?"*)

### What I did

Built Phase 1 and Phase 2 end to end: one provider-agnostic LLM adapter with a
deterministic MOCK provider and a real Claude provider, then the four-step agent
pipeline (classify → retrieve → draft → gate), the API routes that run it, and the
Inbox wiring that shows what it produced. Then measured it against the committed eval
set and got 8/8 on all three axes.

### Files touched

| File | Why |
| --- | --- |
| `lib/vocab.ts` | **New.** The label vocabulary as `as const` tuples — one source of truth. |
| `db/schema.ts` | Enums now take their values from `lib/vocab.ts`. SQL unchanged (verified). |
| `lib/types.ts` | Derives the TS unions from `lib/vocab.ts` instead of from the Drizzle enums. |
| `lib/llm.ts` | The single adapter: zod schemas, `LlmProvider` interface, `LlmError`, `getLlm()`. |
| `lib/providers/mock.ts` | Deterministic rule-based provider (default). |
| `lib/providers/anthropic.ts` | Real Claude provider via the official SDK + structured outputs. |
| `lib/agent/prompts.ts` | Every prompt sent to a real model, in one reviewable file. |
| `lib/agent/tokenize.ts` | Stopwords, a crude stemmer, tokenizer. |
| `lib/agent/retrieve.ts` | BM25 retrieval + the `coverage` signal. Pure function. |
| `lib/agent/gate.ts` | The confidence gate: risky intents + three thresholds. |
| `lib/agent/pipeline.ts` | The four steps, pure with respect to the database. |
| `lib/agent/run.ts` | The DB side: load, run the pipeline, write the draft, update the thread. |
| `app/api/threads/[id]/run/route.ts` | POST — run the agent on one thread. |
| `app/api/agent/run-new/route.ts` | POST — run the agent on every thread still at "new". |
| `components/RunAgentButton.tsx` | Posts, then `router.refresh()` so the page re-reads Postgres. |
| `components/DraftCard.tsx` | Draft, confidence, citations, and the held-for-a-human reason. |
| `app/inbox/page.tsx` | Now loads the latest draft per thread and the chunk labels for citations. |
| `scripts/eval-local.ts` | **New.** Runs the eval set with no database and no API key. |
| `package.json` | Added `npm run evals:local`; added `@anthropic-ai/sdk` and `zod`. |

### Decisions and tradeoffs

- **Used the official `@anthropic-ai/sdk`, not raw `fetch`** — I had planned raw `fetch`
  to avoid a dependency, and checked Anthropic's current API reference before writing
  the provider. It is explicit that a TypeScript project should use the SDK, and that
  the current default model is `claude-opus-5-5`. Both corrected. Overridable with
  `ANTHROPIC_MODEL` if you want to trade quality for cost — that is your call, not mine.
- **Structured outputs (`messages.parse` + `zodOutputFormat`) rather than asking for
  JSON in the prompt.** The API constrains the response to the schema, so there is no
  brittle "find the JSON in the prose" parsing to debug at 2am.
- **MOCK is rule-based, not a canned lookup table.** The brief said "returns fixed
  responses". Taken literally that breaks the live demo: a grader typing a new message
  into the form would get a canned answer about someone else's order, and the eval set
  would only be measuring whether I had hardcoded the answers. So MOCK is a keyword
  classifier plus an extractive composer — deterministic (same input, byte-identical
  output, no network) but it genuinely processes arbitrary input. It is labelled in the
  file header as not being a language model, because it isn't one.
- **No server-side refusal fallback; a refusal escalates to a human instead.**
  Anthropic's reference recommends enabling `fallbacks` by default so a declined request
  silently retries on another model. I deliberately did not: in a support desk, "the
  model would not answer this" is exactly the signal that a person should look at it.
  Retrying on a second model would discard that signal. The same applies to timeouts and
  junk output — `lib/agent/pipeline.ts` catches every provider failure and escalates the
  thread with the error as the reason, rather than returning a 500.
- **Four independent gate reasons, not one blended score.** A single weighted number
  lets a confident classifier mask the fact that retrieval found nothing, and it cannot
  tell a reviewer *why* something was escalated. So: risky intent (refunds, legal),
  coverage floor, classifier-confidence floor, draft-confidence floor — each producing a
  sentence a human reads. Thresholds are exported as `GATE_THRESHOLDS` so the README and
  the evals page can quote the real numbers.
- **Refunds and legal escalate as policy, not as capability.** Even a perfect draft about
  a refund is a decision about the company's money. Those keywords escalate regardless of
  how confident the agent is.
- **BM25 keyword retrieval, not embeddings.** No API key (so the demo and evals run with
  zero secrets), fully deterministic (so an eval score means something), ~30 lines I can
  explain. The tradeoff is real and worth saying out loud in the interview: BM25 matches
  words, not meaning, so "my grinder is knackered" retrieves nothing where "broken"
  would. That is precisely the case the gate catches.
- **The pipeline is pure; only `run.ts` touches Postgres.** This is what lets
  `scripts/eval-local.ts` score the *same code path* the Inbox uses against in-memory
  fixtures, with no database at all — and it is what Phase 6's evals page will reuse.
- **Re-running inserts a new draft row rather than overwriting.** What the agent proposed
  is part of the honest record; the UI just shows the most recent one.
- **Running the agent on an already-answered thread is refused.** It would move the thread
  back to "drafted" while `answeredAt` stayed set, quietly corrupting median handle time.
- **`run-new` is sequential, not `Promise.all`.** The Neon HTTP driver makes one request
  per query; firing fifteen pipelines at once just invites rate limits.

### Measured results

`npm run evals:local` (provider MOCK, no database, no API key):

```
classification 8/8   grounding 8/8   escalation 8/8
```

**Two defects found by measuring rather than assuming:**

1. **Retrieval ignored document titles.** Chunks store only body text, so a question about
   "delivery" could not match a chunk that only ever says "shipping" — the topic lived in
   the title `Shipping & Delivery`, which was never scored. Retrieval now scores
   `title + "\n" + content` while still citing the chunk.
2. **Singular/plural and verb endings broke matching.** `bags` vs `bag`, `arrives` vs
   `arrived`, `shipping` vs `ship`, `deliveries` vs `delivery` were all distinct tokens,
   which sank coverage on half the cases. Added a nine-line suffix stripper with a
   doubled-consonant rule (`shipping` → `shipp` → `ship`). Not a real Porter stemmer, and
   the header says so.

**Honest caveat on 8/8, which I would rather say than have an interviewer find:** I wrote
both the MOCK rules and the eval set in this same session, so this score measures internal
consistency more than capability. Its real value is as a regression gate — it will catch me
breaking retrieval in Phase 4. The number that would mean something is the same eval set
run against `LLM_PROVIDER=ANTHROPIC`, which is one env var away and which I have not run,
because it needs your API key.

**Also weakly constrained:** with only 8 cases the coverage floor is pinned only to the band
between 0.25 (the wholesale case, which must escalate) and 0.38 (the subscription case, which
must not). It sits at 0.30. That is a 0.05 margin on one side — more eval cases would pin it
down properly, and that is a real Phase 6 follow-up rather than a thing I have solved.

### Commits in this entry

```
refactor(db): one source of truth for the label vocabulary
feat(llm): provider-agnostic adapter with a deterministic MOCK provider
feat(agent): BM25 retrieval, confidence gate, and the four-step pipeline
feat(api): endpoints to run the agent on one thread or all new threads
feat(ui): run-agent buttons and the draft card on the Inbox
test(evals): local eval runner that needs no database and no API key
```

---

## Entry #3 — Config consolidation, ARCHITECTURE.md, verifiable citations, Phases 3 and 4

**Timestamp:** 2026-12-10

### My prompt (verbatim)

```text
## A. Write `docs/ARCHITECTURE.md` (keep it under 150 lines)
- A request walkthrough: what happens, file by file, from "user clicks Run agent" to "a draft row exists". Name the actual functions in order.
- A "where to change what" table. One row per likely live-interview change, with the ONE file and function to touch:
  - add a new ticket category
  - change the confidence threshold for escalation
  - add a new risk rule (e.g. escalate anything mentioning a chargeback)
  - change how KB text is chunked
  - swap the LLM provider
- If any of those is currently a multi-file change, refactor it now so it isn't. Thresholds and rules go in one config module, not scattered as literals.
- A short "known limits" section — things we deliberately didn't build and why. Honesty scores here.

## B. Citations must be verifiable in the UI
A draft that claims citations but doesn't let you inspect them is indistinguishable from a hallucination. In the thread detail view, each citation is clickable and reveals the exact stored chunk text it came from. This is the moment that proves the agent is grounded, so build it properly.

## Then phases 3 and 4
Phase 3 — thread detail page: full message history, the agent's draft with its classification, confidence, citations, and the escalation reason when present. Approve / edit-then-approve / reject. Approve writes a real `messages` row and flips the thread to `answered`. Plus the new-message form, so I can type a fresh customer question in the demo and watch it go end to end.

Phase 4 — Knowledge page: paste KB text, chunk it, store it. A doc added through the UI must be citable by the agent on the very next run. Show the chunk count after ingest so it's visibly real.

## Rules still in force
- Append to `docs/AI_SESSION_LOG.md` as you go.
- Every state is real: loading, empty, and error states included. No fake numbers anywhere.
- Prefer readable over clever. I have to explain every line out loud.
- At the end, give me the commands to redeploy to production, and tell me exactly what I should click through on the live URL to confirm phases 3–4 work there — not just locally.
```

### What I did

**A — the config refactor came first**, because four of the five requested changes were
genuinely multi-file before it. Created `lib/config.ts` and deleted `lib/vocab.ts` and
`lib/types.ts`, folding both into it. Then `docs/ARCHITECTURE.md` (112 lines).

**B — citations.** `components/CitationList.tsx` renders one expandable entry per cited
id; expanding shows the exact stored `kb_chunks.content`, looked up by id from Postgres
on that request.

**Phase 3** — thread detail page, approve / edit-then-approve / reject, new-message form.
**Phase 4** — Knowledge page: paste, chunk, store, with the real chunk count reported back.

### Files touched

| File | Why |
| --- | --- |
| `lib/config.ts` | **New.** Every knob: taxonomy, category rules, keyword lists, gate thresholds, risk rules, retrieval params, chunk size, provider defaults. Imports nothing. |
| `lib/vocab.ts`, `lib/types.ts` | **Deleted**, folded into `lib/config.ts`. |
| `db/schema.ts` | Enums read from `lib/config.ts`; added `drafts.resolution_note`. |
| `drizzle/0001_draft_resolution_note.sql` | **New migration.** One `ALTER TABLE`. |
| `lib/agent/gate.ts` | Now pure logic; thresholds and risk rules come from config. Added `trippedBy`. |
| `lib/agent/retrieve.ts`, `lib/chunk.ts` | BM25 params, `topK` and chunk size from config. |
| `lib/providers/mock.ts` | All keyword lists and confidence numbers now from config. |
| `lib/providers/anthropic.ts`, `lib/llm.ts`, `lib/agent/prompts.ts`, `lib/agent/pipeline.ts`, `seed/eval-cases.ts` | Import rewiring. |
| `lib/review.ts` | **New.** `approveDraft()`, `rejectDraft()` — the only place a draft becomes a sent reply. |
| `lib/inbox.ts` | **New.** `createThreadAndRunAgent()` + zod validation. |
| `lib/kb.ts` | **New.** `addKbDocument()` — chunks with the same `chunkDocument()` the seed uses. |
| `app/api/drafts/[id]/approve/route.ts`, `.../reject/route.ts`, `app/api/threads/route.ts`, `app/api/kb/documents/route.ts` | **New.** Thin routes over those modules. |
| `app/inbox/[id]/page.tsx` | **New.** Full history, agent output, inspectable citations, review panel. |
| `app/inbox/new/page.tsx`, `components/NewMessageForm.tsx` | **New.** A fresh question, end to end. |
| `app/knowledge/page.tsx`, `components/KbIngestForm.tsx` | **New** / replaced the not-built placeholder. |
| `components/CitationList.tsx`, `components/DraftReview.tsx`, `components/StatusBadge.tsx`, `components/LoadingRows.tsx` | **New.** |
| `components/DraftCard.tsx` | **Deleted** — superseded by the detail page. |
| `app/inbox/loading.tsx`, `app/inbox/[id]/loading.tsx`, `app/knowledge/loading.tsx`, `app/error.tsx`, `app/not-found.tsx` | **New.** Real loading / error / not-found states. |
| `app/inbox/page.tsx` | Rows link to the detail page; compact draft summary instead of the full card. |
| `lib/format.ts` | Added `absoluteTime()` and `duration()`. |
| `docs/ARCHITECTURE.md` | **New.** |

### Decisions and tradeoffs

- **`Record<Category, CategoryRule>` is why "add a category" is one file.** Appending to
  `CATEGORIES` without adding the rule is a **compile error**, not a runtime surprise. A
  category still needs `npm run db:generate && npm run db:migrate` because it is a
  Postgres enum — the table in ARCHITECTURE.md says so rather than pretending otherwise.
- **Category matching priority is an explicit `priority` field, not array order.** The
  `CATEGORIES` array order *is* the Postgres enum order, so reordering it would be a
  migration. Matching order and storage order had to stop being the same thing.
- **"Swap the provider" is zero files** (an env var). "Add a *new* provider" is two —
  a new file plus one branch in `getLlm()`. I could have hidden that behind a registry in
  config, but config would then have to import every provider, which would pull the
  Anthropic SDK into the bundle even in MOCK mode. One honest line in a table beat that.
- **Refactor verified as behaviour-preserving, not assumed:** `npm run evals:local` is
  still 8/8 on all three axes, and `drizzle-kit generate` reported "No schema changes"
  before I added `resolution_note`.
- **`drafts.body` is never overwritten.** What the agent proposed stays; what the human
  sent goes in `finalBody`. You can always see how far the human had to move the wording.
- **The server decides whether a draft was edited**, by comparing submitted text with
  `drafts.body`. The client cannot claim "I didn't change it" — attribution of the stored
  `messages` row (`agent` vs `human`) depends on it, and the metrics page will count that.
- **Rejecting writes no `messages` row**, because nothing was sent. It records a
  `resolutionNote` and returns the thread to `needs_human`. That needed the new column:
  I did not want to overwrite the gate's own `needsHumanReason`, since both are part of
  the record.
- **Rejecting is two-step.** The button reveals a note field and a confirm. Not a
  confirmation dialog for its own sake — it exists because the reason is stored.
- **`createThreadAndRunAgent()` saves the thread before running the agent**, and returns
  `agentRan: false` with the error if the agent fails. The Neon HTTP driver has no
  interactive transactions, so this is the honest shape: the customer's message is never
  lost because the model had a bad minute, and the form says exactly what happened.
- **A citation that points at a deleted chunk is rendered as a red "no longer in the
  knowledge base" row**, not silently dropped. Silently dropping it would make a broken
  citation look like a correct one.
- **Loading skeletons are shapes, never digits.** A skeleton showing numbers would be
  inventing data, however briefly.
- **`app/error.tsx` shows the real error message and the server digest.** The only people
  looking at this app are me and a grader; a friendly lie would cost me the debugging.

### Verified, and what I could not verify

Verified locally: `tsc --noEmit` clean, `next build` clean with all 14 routes registered,
`npm run evals:local` 8/8, and a `next start` smoke test — `/inbox`, `/inbox/new`,
`/knowledge`, `/metrics`, `/evals` all 200; the form fields render; every write endpoint
returns a clean **400 with a JSON error**, never an unhandled 500.

**Honestly: I have not exercised any database-dependent flow.** There is no
`DATABASE_URL` on this machine, so approve, edit, reject, thread creation and KB ingest
have been type-checked, built and reasoned about but **not run against Postgres**. The
click-through list at the end of my reply is exactly the set of things that needs a real
database to prove, and it is for you to run.

One thing I got wrong mid-check and corrected: I saw `/inbox/thr_nope` return HTTP 200
and took it for a bug in the `notFound()` path. It is not — with no database the page
correctly renders the "can't read from the database" notice, and 200 is right for that.
The string I had grepped for was the not-found boundary markup that Next ships in the
same payload. The genuine 404 path still needs a database to test.

### Commits in this entry

```
refactor(config): one module for every agent knob
feat(db): record how a human resolved a draft (migration 0001)
feat(review): approve, edit-then-approve, and reject a draft
feat(inbox): thread detail page with inspectable citations
feat(inbox): new customer message form, end to end
feat(knowledge): paste, chunk and store knowledge-base documents
feat(ui): real loading, error and not-found states
docs: ARCHITECTURE.md with a request walkthrough and where-to-change-what
```

---

## Entry #4 — Verification against Postgres, then Phases 5 and 6

**Timestamp:** 2026-12-10

### My prompt (verbatim)

```text
Two corrections before you start.

1. **Deployment is automatic now.** The repo is connected to Vercel; every push to main deploys itself. Never run `npx vercel --prod` — it isn't logged in and isn't needed. "Deploy" = commit and push.

2. **You now have a database.** `.env.local` exists with a live Neon DATABASE_URL, and migration 0001 is applied. So the "I could not verify" list from last time is no longer acceptable: approve, edit-then-approve, reject, new-thread creation, KB ingest and the /inbox/thr_nope 404 are all runnable locally. Before you write phases 5–6, exercise every one of those flows against Postgres and tell me what you found. If a flow is broken, fixing it comes before any new feature.

## Phase 5 — Metrics
Real SQL aggregates over the actual tables. Volume by category, % auto-draftable, % escalated, median handle time. Rules:
- Every number traces to a query you can point at. No computed-in-React fakery, no hardcoded anything.
- An empty database shows "no data yet", not zeros — zero and unknown are different claims.
- Show the denominator next to every percentage. "83% auto-draftable" over 6 threads is a different statement than over 600, and a metrics page that hides n is lying by omission.

## Phase 6 — Evals (this is the differentiator, give it the most care)
- A "Run evals" button that executes the committed labeled set and writes `eval_runs` + per-case `eval_results`.
- A scoreboard: current score per axis, and run history so a regression is visible as a drop over time.
- Per-case detail: which case failed, what was expected, what the agent actually produced, and why the grader scored it that way. A failing case must be diagnosable from the page alone.

## The honesty panel — build this into the Evals page itself
You told me the 8/8 is weak evidence because you authored both the MOCK rules and the eval set in the same session, and that the coverage floor is only pinned to 0.25–0.38 by 8 cases. Put that on the page, in plain words, next to the score. Not buried in the README — on the page, where anyone reading the number also reads what it's worth.

A metrics page that states the limits of its own metric is the most senior thing in this whole project. Most candidates ship a green checkmark. Make the caveat specific and quantified, not a humble disclaimer.

## Rules still in force
- Append to docs/AI_SESSION_LOG.md.
- No fake numbers, no placeholder UI, real loading/empty/error states.
- Readable over clever — I explain every line out loud in an interview.
- Commit in honest slices, then push (which deploys).
- End with what you verified against Postgres, and what you did not.
```

### What the verification found

First, an environment detour worth recording. The database would not connect:
`fetch failed`, while `curl` reached the same host fine. Cause: this machine
routes through an HTTP proxy (`HTTPS_PROXY` is set) and Node's built-in `fetch`
ignores proxy environment variables, so the Neon HTTP driver timed out at
connect. Fixed by running my own commands with `NODE_USE_ENV_PROXY=1`. This is
**my sandbox only** — nothing was committed for it and nothing changed in the
app, which is why `npm run db:migrate` worked for you without it.

Then I wrote a throwaway harness that drives every flow over HTTP against a
production build and asserts the resulting **rows**, not the HTML. Result:
**34 of 35 checks passed.** Verified against Postgres:

- **Approve as written** → thread `answered` with `answered_at` set, draft
  `approved`, one new `messages` row with `role=agent`, `final_body` equal to
  the agent's body.
- **Edit then approve** → draft `edited`, message `role=human`, `drafts.body`
  **not** overwritten, `final_body` holding the edited text, the sent message
  equal to `final_body`, and `resolution_note` recording that a human edited it.
- **Reject** → draft `rejected`, note stored verbatim, **no** message row
  written, thread back to `needs_human`, `answered_at` still null.
- **Guards** → approving an already-approved draft returns 400; re-running the
  agent on an answered thread returns 400; invalid form posts return 400 with a
  readable message instead of a 500.
- **New thread via the form** → thread created, classified (`shipping` / `low`),
  draft row with 3 citations and confidence 0.885.
- **KB ingest** → document row created, and the chunk count the API reported
  equals the number of rows actually in `kb_chunks`.
- **A doc added through the UI is citable on the very next run** → I ingested a
  gift-card policy, then asked "Do your gift cards expire, and can I use one on
  a subscription?" and the draft cited 2 chunks from that brand-new document.
- **Citations are really resolved from storage** → the thread page contains the
  cited chunk's exact stored text and its `kb_chunks.id`.

**The one failure was real, and it was the 404.** `/inbox/thr_doesnotexist`
returns HTTP **200**. I had flagged this in the previous session and then
talked myself out of it, because with no `DATABASE_URL` the page correctly
rendered the database-error notice instead. With a database it reproduces every
time. I was wrong to drop it.

Root cause, measured rather than guessed: the route **streams**. The response
carries `Transfer-Encoding: chunked`, so the 200 status line is already on the
wire before the lookup finishes; a genuinely unmatched URL returns a real 404
with a `Content-Length`. I tested three fixes and measured each with
`curl -D`: removing `loading.tsx` (still 200), removing `force-dynamic` (still
200), and moving the lookup into `generateMetadata`, which is awaited before
streaming begins (still 200). I kept the `generateMetadata` lookup for the page
title, added a segment-local not-found page with a message explaining the real
cause, corrected the comment in the code to say what I actually measured, and
recorded it in `docs/ARCHITECTURE.md`. **It is not fixed.**

Two harness assertions also failed and were my mistakes, not the app's: React
emits `<!-- -->` between adjacent text nodes, so `8/8` arrives in the HTML as
`8<!-- -->/<!-- -->8`. The page renders correctly; the harness now strips those
separators before matching.

### Phase 5 — Metrics

`lib/metrics.ts` holds each aggregate as a named query constant, executed with
`sql.raw` and **rendered on the page** from the same constant, so the SQL shown
can never drift from the SQL run. Verified every figure against the database by
hand: 12/17 auto-draftable (71%), 5/17 escalated (29%), median handle time over
2 answered threads.

- `distinct on (thread_id) order by created_at desc` for the automation rate.
  Re-running the agent inserts a new draft, so counting all drafts would let one
  re-run move the number. Only the latest draft per thread counts.
- `percentile_cont` in Postgres, not sorting in JS. It returns NULL on an empty
  set and that NULL is preserved to the page, so it says "no data yet" rather
  than claiming a median of zero.
- Every percentage carries its denominator, and the escalation card states how
  many points one thread is worth at the current n.
- The handle-time card says outright that seeded threads have backdated
  `created_at`, so for those it measures the age of a seeded message.

### Phase 6 — Evals

- **One grader.** `lib/evals/grade.ts` is now the only implementation of the
  three axes, used by the button **and** by `npm run evals:local`. It had lived
  inside the CLI script; the comment claiming it was shared would have been a
  lie, so I moved it and re-ran: still 8/8.
- **Migration 0002** adds `draft_body`, `coverage`, `confidence`,
  `missing_keywords` and `gate_reason` to `eval_results`. "Diagnosable from the
  page alone" is not possible without them.
- **Run history** compares each run with the one below it. Verified with a
  **real regression**: setting the coverage floor to 0.90 dropped escalation
  from 8/8 to **3/8** and the table showed "−5 regression"; reverting it and
  running again showed "+5". Both are genuine `eval_runs` rows. I then reverted
  `lib/config.ts` (confirmed with `git diff`) and reseeded.
- **Determinism checked**, not assumed: two consecutive runs scored identically.

### The honesty panel, now quantified

You asked for specific and quantified rather than a humble disclaimer, so I
wrote `scripts/threshold-sweep.ts` (`npm run evals:sweep`) which re-applies the
**real** gate at every value from 0.00 to 1.00 and reports which values still
score 8/8. `applyGate` gained an optional threshold override for this; the app
always uses the configured values. Measured:

| Threshold | Configured | Scores 8/8 for any value in | Width |
| --- | --- | --- | --- |
| `minCoverage` | 0.30 | [0.26, 0.37] | 0.11 |
| `minClassificationConfidence` | 0.55 | [0.00, 0.70] | 0.70 |
| `minDraftConfidence` | 0.45 | [0.00, 0.89] | 0.89 |

The sharp finding: **two of the three thresholds could be set to zero —
disabling them entirely — and this eval set would still score 8/8.** So the
score validates the coverage floor loosely and the other two not at all. That
is on the page, with the numbers, next to the score. My earlier "0.25–0.38"
claim was from memory and slightly wrong; the measured band is [0.26, 0.37].

### Files touched

| File | Why |
| --- | --- |
| `lib/metrics.ts` | **New.** Query constants + `loadMetrics()`. |
| `app/metrics/page.tsx`, `app/metrics/loading.tsx` | **New** / replaced the not-built stub. |
| `lib/evals/grade.ts` | **New.** The shared grader, one sentence per axis. |
| `lib/evals/run.ts`, `lib/evals/load.ts` | **New.** Runner and page queries. |
| `app/api/evals/run/route.ts` | **New.** No request body, so runs stay comparable. |
| `app/evals/page.tsx`, `app/evals/loading.tsx` | **New** / replaced the stub. |
| `components/RunEvalsButton.tsx` | **New.** Busy and error states, `router.refresh()`. |
| `scripts/threshold-sweep.ts` | **New.** The measurement behind the honesty panel. |
| `scripts/eval-local.ts` | Refactored onto the shared grader. |
| `lib/agent/gate.ts` | Optional threshold override, for the sweep only. |
| `db/schema.ts`, `drizzle/0002_eval_result_diagnostics.sql` | Five diagnostic columns. |
| `app/inbox/[id]/page.tsx`, `app/inbox/[id]/not-found.tsx` | `generateMetadata`, better not-found page, corrected comment. |
| `docs/ARCHITECTURE.md` | Measured bands, the 404 limit, two new table rows. 129 lines. |
| `README.md` | Phases 5–6 done, `evals:sweep`, the 0002 migration note. |
| `AGENTS.md` | Committed as generated by `next dev`. |

### Verified, and what I did not verify

Against the real Neon database: everything in the two sections above —
approve, edit-then-approve, reject, the guards, thread creation, KB ingest,
next-run citability, citation resolution, every metrics figure cross-checked
against SQL, both evals empty states, two eval runs, a real regression and its
recovery. Plus `tsc --noEmit` clean, `next build` clean with all 15 routes,
`evals:local` 8/8 and `evals:sweep` reproducing the bands.

Not verified: **the 404 status code is still wrong** (200), and I have not run
anything under `LLM_PROVIDER=ANTHROPIC` — there is no API key here, so every
measurement in this entry is MOCK. The database was reseeded at the end, so the
live site starts at 15 threads, 6 documents, 20 chunks, 8 eval cases and **zero**
eval runs: the evals page shows its real empty state until the button is pressed.

### Commits in this entry

```
feat(metrics): page from real SQL aggregates, with the SQL on the page
feat(db): diagnostic columns on eval_results (migration 0002)
feat(evals): one grader, shared by the page and the CLI
feat(evals): run the committed set and store every run
feat(evals): scoreboard, run history, per-case diagnosis, honesty panel
fix(inbox): better not-found page for an unknown thread, and the truth about its status code
chore: commit AGENTS.md as generated by next dev
docs: record the measured threshold bands and the 404 limit
```

---

## Entry #5 — Phase 7: the submission documents (feature freeze)

**Timestamp:** 2026-12-10

### My prompt (verbatim)

```text
Phase 7. Feature freeze: no new functionality from here. Anything you're tempted to add goes in "what I'd do next" instead.

## 1. docs/PROBLEM.md — the problem description (most important deliverable here)
Will be pasted into a Google Doc for the submission. ~800-1200 words, plain prose, no marketing voice:
- The problem and who has it.
- What the system does, and the agent pipeline in order.
- Why human-in-the-loop: the four independent gate reasons and why a blended confidence score would have been worse.
- How it's measured, and — stated plainly — what the 8-case eval set does and does not establish, with the measured threshold bands.
- Architecture and the real tradeoffs: HTTP driver vs pooled TCP, Postgres enums for the label vocabulary, MOCK as a rule-based provider rather than canned responses, no refusal fallbacks.
- Known limits, including the 404 status-code bug.
- What I'd build next with more time.
Write it so someone who has never seen the code understands the design decisions and believes I made them.

## 2. README final pass
Accurate against what now exists. Quickstart that works from a clean clone. Keep every honest caveat — do not polish them away. Link ARCHITECTURE.md and PROBLEM.md.

## 3. docs/ACHIEVEMENTS.md — top 3, with deep links
Three things, each with a one-paragraph case and direct links to the exact files/lines:
- the threshold sweep and the honesty panel (auditing my own evidence);
- the gate design — risky intent as policy, independent of confidence;
- the verification harness that asserted database rows rather than HTML, and the bug it caught that I had previously talked myself out of.
Each must say what it demonstrates about how I work, not just what it does.

## 4. docs/DEMO_SCRIPT.md
A 2-3 minute walkthrough, timestamped, ending on the evals honesty panel. Include the exact sentences to say at each step. Assume the viewer has 90 seconds of patience.

## 5. The 404
Don't fix it under freeze, but add one line to the known-limits entry naming the remedy you'd use (checking thread existence in middleware, before the streamed render begins) so it reads as a diagnosed-and-deferred bug rather than an open mystery.

Then commit and push. End with a submission checklist of anything still outstanding.
```

### What I did

Documents only. **No application code changed in this entry** — the freeze held.

**`docs/PROBLEM.md`** (new, ~1,220 words). Covers every requested section. It
landed 18 words over the 1,200 cap after four trimming passes; I stopped there
rather than cut honesty content, since the remaining candidates were the
"nothing here measures whether a reply is good" line and the measured threshold
table.

**README final pass.** Two genuine inaccuracies found and fixed, which is the
point of doing the pass against the code rather than from memory:

1. **The documented pipeline order was wrong.** Three places said
   "classify → retrieve → draft → gate". `runPipeline()` calls `retrieve()`
   *first*, deliberately, so a reviewer still gets the relevant excerpts when
   the provider fails. Corrected everywhere, with that reason stated.
2. **`GATE_THRESHOLDS` was still attributed to `lib/agent/gate.ts`**, where it
   lived before the Phase 3–4 config refactor. It is in `lib/config.ts`.

Also replaced the stale "coverage floor … band 0.25–0.38" caveat with the
measured table, un-marked Phase 6 as unbuilt, rewrote the build-status note
(the old one said routes for unbuilt phases say they are not built — no longer
true of any route), added the 404 as a named known bug, un-stale'd the file
tree, and linked all four documents.

**`docs/ACHIEVEMENTS.md`** (new). Three achievements with 16 line-level links,
every one of which I opened and checked renders the line I claim it does.
Achievement 3 is the verification harness — which was deliberately temporary and
is *not* in the repo, so rather than link code that does not exist it links the
log entry that records what it asserted, the diagnosis comment in the page, and
commit `73b2c44`.

**`docs/DEMO_SCRIPT.md`** (new). Timestamped to 2m40s, ending on the honesty
panel, with the sentences to say. I verified every UI label it quotes exists
("Run agent on N new", "Send my edited reply", "Chunk & store", "Fill in an
example") and I **measured** the claim that the example gift-card document
chunks into two: `chunkDocument()` on that exact text returns 2 chunks of 273
and 342 characters. It also lists two things *not* to demo and why.

**The 404.** One line added to the known-limits entry naming the remedy —
an existence check in `middleware.ts`, which runs before the streamed render
begins. Not fixed, as instructed.

### Files touched

| File | Why |
| --- | --- |
| `docs/PROBLEM.md` | **New.** The submission's problem description. |
| `docs/ACHIEVEMENTS.md` | **New.** Top three with line-level links. |
| `docs/DEMO_SCRIPT.md` | **New.** Timestamped walkthrough. |
| `docs/ARCHITECTURE.md` | The 404 remedy line. 131 lines, still under 150. |
| `README.md` | Pipeline order, `GATE_THRESHOLDS` location, measured bands, phase status, file tree, document links. |

### Still outstanding

- **The live URL is not in the README.** I do not know the Vercel production
  domain, so I left an explicit placeholder rather than invent one.
- **The demo video** is unrecorded; the script exists.
- **The 404 status code** remains, by instruction.
- Nothing has been run under `LLM_PROVIDER=ANTHROPIC` — there is no API key
  here, so every number in this repo is from the MOCK provider.

### Commits in this entry

```
docs: problem description, achievements, demo script, README accuracy pass
```

---

## Entry #6 — Citation relevance floor documented; stale-inbox bug NOT fixed

**Timestamp:** 2026-12-10

### My prompt (verbatim, abridged to the two tasks)

```text
Targeted unfreeze: one bug fix and one doc addition. Nothing else.

## The bug — stale inbox after "Run agent on 15 new"
Reproduced on the live production deployment [...] The writes were fine; the UI was stale.
- router.refresh() is ALREADY called — components/RunAgentButton.tsx:37 — and /inbox is already force-dynamic.
- The identical mechanism WORKS on /evals.
Diagnose it, don't guess [...] verify the fix on the deployed URL, not just locally.

## The doc addition — no relevance floor on citations
[a shipping question cited a warranty chunk because retrieval returns the top 3 regardless of score]
Add this to known limits [...] State the remedy you'd use without implementing it.
```

### Done

`docs/ARCHITECTURE.md` now records the **no relevance floor on citations** limit,
with the production example and the remedy I would use: a minimum BM25 score per
chunk, or better, citing only chunks above a fraction of the top hit (~40%), so
one strong match cannot drag two weak ones in with it. Not implemented.

### NOT done — and what I found before I ran out of budget

**The stale-inbox bug is not fixed.** I ruled out the two things the prompt
ruled out, and confirmed from the source that the cause is not the button:
`RunAgentButton.run()` and `RunEvalsButton.run()` are functionally identical
(same `fetch` → `body.ok` check → `router.refresh()` → `setBusy(false)` in
`finally`), and `app/inbox/page.tsx` and `app/evals/page.tsx` carry identical
route config — both `export const dynamic = "force-dynamic"`, and there is no
`revalidate`, `unstable_cache`, `fetchCache` or `next: {}` fetch option anywhere
in `app/`, `lib/`, `db/` or `next.config.ts`. So the difference is not in route
configuration either, which eliminates my leading hypothesis.

**I could not measure the deployed behaviour at all, for a reason that matters
more than the bug:** the production deployment is behind **Vercel
Authentication**. Both `/inbox` and `/evals` return `302` to
`https://vercel.com/sso-api?...`, and following the redirect ends at
`vercel.com/login`. Every response carries `Cache-Control: no-store, max-age=0`
and no `x-vercel-cache` header, because none of them is the app — they are all
the SSO gate. That means the edge-caching hypothesis is untested, not excluded:
I never received a single response from the application itself.

It also means the submission's "live URL, no sign-in" requirement is currently
**not met**. That has to be turned off in the Vercel project settings
(Deployment Protection) before anything about the live URL can be verified,
including this bug.

### Commits in this entry

```
docs: no relevance floor on citations, and why the stale-inbox bug is still open
```

---

## Entry #7 — The stale inbox was not a bug. The 18 seconds were.

**Timestamp:** 2026-12-10

**This entry supersedes the conclusion of entry #6.** That entry is left exactly
as written, because the log is append-only and being wrong in it is part of the
record.

### My prompt (verbatim, abridged to the findings)

```text
Since your last entry, the stale-inbox bug was resolved — as not-a-bug — and the real cause was found and fixed.

Before the fix, clicking "Run agent on 15 new" on production:
  busy state cleared at 18369ms | UI updated at 19899ms

So router.refresh() was always working — it lands ~1.5s after the POST resolves. The original bug report came from a screenshot taken in that 1.5-second gap. Your instinct that it wasn't the button and wasn't route config was right; the edge-caching hypothesis was never needed.

Root cause of the 18 seconds: x-vercel-id returned bom1::iad1. Functions executed in Washington DC while the Neon project is in AWS ap-southeast-1 (Singapore), so every query in the pipeline crossed the Pacific — roughly 1.2s per thread. A second run with nothing to do took 1.1s, which ruled out cold start and isolated it to per-thread round trips.

Fix: vercel.json pinning "regions": ["sin1"]. After deploying and confirming bom1::sin1:
  POST done at 1031ms | UI updated at 1286ms
An 18× improvement on the same operation.
```

### What I hypothesised, and what I could not measure

I eliminated two things from the source and was right to: the button
(`RunAgentButton.run()` and `RunEvalsButton.run()` are functionally identical)
and route configuration (both pages `force-dynamic`, with no `revalidate`,
`unstable_cache`, `fetchCache` or per-fetch cache option anywhere in the
project). My remaining hypothesis was RSC payload caching at Vercel's edge.

I could not test it. Every request I made to the deployment returned `302` to
`vercel.com/sso-api` and ended at `vercel.com/login`, because Deployment
Protection was on, so the only headers I ever measured belonged to the SSO gate
rather than the application. I reported that honestly as "untested, not ruled
out" — and then drew a conclusion that went further than my evidence: I called
the stale inbox an open bug when what I actually had was an unexplained report
and no measurements.

### What the measurement showed

Timed from inside an authenticated browser session:

| | Before | After |
| --- | --- | --- |
| POST resolved / busy cleared | 18369 ms | 1031 ms |
| UI updated | 19899 ms | 1286 ms |
| Gap between the two | ~1.5 s | ~255 ms |

**There was no stale-UI bug.** `router.refresh()` worked the whole time; it
simply lands about 1.5 seconds after the POST resolves, and the original
screenshot was taken inside that gap. The idle button label is what made the gap
look like a finished operation — the button stops saying "Running…" when the
POST resolves, not when the refreshed server render arrives.

The real defect was the 18 seconds, and it was geography. `x-vercel-id` reported
`bom1::iad1`: functions executing in Washington DC against a Neon project in
`ap-southeast-1`, so every query in the pipeline crossed the Pacific — about
1.2s per thread across 15 threads. A second run with nothing to do took 1.1s,
which is what rules out cold start and pins it to per-thread round trips rather
than per-request startup. `vercel.json` with `"regions": ["sin1"]` fixed it:
same operation, 18× faster.

The part worth keeping: this is the one hypothesis I never would have reached
from the code, because nothing in the code is wrong. The HTTP driver choice is
still right. What it changes is that **function/database co-location stops being
a tuning detail and becomes correctness-adjacent**, because one query's latency
multiplies by every step in the pipeline — exactly the shape of cost that
disappears in local development, where both ends are on the same machine.

### Reconciliation done in this entry

- `docs/ARCHITECTURE.md` — new "where to change what" row: **deployment region →
  `vercel.json`**, with both measured numbers. It was an undocumented knob.
- `docs/PROBLEM.md` — one sentence added to the HTTP-driver tradeoff saying the
  driver is sound but makes co-location correctness-adjacent, with the 1s → 18s
  illustration.
- I grepped `README.md` and all of `docs/` (excluding this log) for any surviving
  claim that the stale inbox was an open bug or that production latency was
  untested. **There were none** — that claim only ever existed in entry #6 and in
  commit `238a652`'s message, both of which are immutable by design. Nothing else
  needed correcting.
- Entry #6 and commit `238a652` are left standing and now read as a superseded
  conclusion, which is what the append-only rule is for.

### Commits in this entry

```
docs: reconcile the stale-inbox report — not a bug, and the region fix that was
```

---

## Entry #8 — Clean-clone verification and a re-timed demo script

**Timestamp:** 2026-12-10

### My prompt (verbatim, abridged to the two tasks)

```text
Two final checks, then we're done. Docs and verification only.

## 1. Re-time docs/DEMO_SCRIPT.md against the current build
The script was written when "Run agent on 15 new" took 18 seconds. It now takes about 1 second [...] If the agent-run beat has become too fast to narrate, that's a gain, not a problem — spend the recovered seconds on the evals honesty panel [...] Note the new total.

## 2. Verify the README quickstart from a genuinely clean clone
[...] Clone the public repo into a fresh temp directory outside the project, then follow the README's quickstart exactly as written, as a stranger would [...] Report precisely where it diverges [...] Fix the README to match reality rather than fixing reality to match the README, unless the code is genuinely wrong. If it runs clean first time, say so plainly.
```

### The clean clone: it ran clean first time

I cloned `https://github.com/Hridye5h/support-desk-agent.git` into an empty
directory outside the project — no `node_modules`, no `.next`, no `.env.local` —
and followed the quickstart in order. **Nothing was broken and nothing was
missing.** The clone itself succeeded without credentials, which also confirms
the repo is genuinely public.

| Step | Result |
| --- | --- |
| `git clone` | ok, no auth needed |
| `npm install` | ok, **14s**, 4 moderate advisories from transitive dev deps |
| `cp .env.example .env.local` + paste `DATABASE_URL` | ok |
| `npm run db:migrate` | `Migrations applied.` |
| `npm run db:seed` | 6 docs → 20 chunks, 15 threads, 8 eval cases |
| `npm run build` | ok, **17s**, all 15 routes |
| `npm start` | all six page routes 200, serving the real seeded rows |
| `npm run evals:local` | 8/8 on all three axes |
| `npm run evals:sweep` | reproduced all three documented bands exactly |

**Verification was deliberately read-only.** I did not click "Run agent" or run
the evals against the shared database, because that would have moved it out of
the clean demo state the recording needs. So what this proves is that a stranger
gets a working, correctly-populated app; the write paths were already verified
against Postgres in entry #4.

**One thing that is my machine, not the repo:** every database-touching command
needed `NODE_USE_ENV_PROXY=1`, because this sandbox is behind an HTTP proxy that
Node's built-in `fetch` ignores. A grader does not need it, so it is
deliberately **not** in the README.

### Four divergences, all in the docs

1. **`.env.example` described `MOCK` as "deterministic canned responses"** —
   the single claim every other document in this repo is careful to deny. It is
   a rule-based classifier plus an extractive composer, and the distinction is
   the whole reason the eval scores mean anything. Corrected, since a grader
   reads this file within the first minute.
2. **The scripts table omitted `npm start`.** The script exists in
   `package.json`, but a reader who ran `npm run build` had no documented way to
   serve the result. Added.
3. **"Node 20+" was imprecise.** Next 16 requires `>=20.9.0`. Corrected, with
   the version I actually tested on (24.16.0).
4. **The production path was undocumented.** The quickstart ended at
   `npm run dev`. Added `npm run build` / `npm start`, plus the note that the
   build needs no `DATABASE_URL` because every DB-reading page is
   `force-dynamic` — a claim this run incidentally re-verified, since the build
   ran before I had pasted a connection string in that directory.

I fixed the documents, not the code. Nothing in the application was wrong.

### The demo script, re-timed

The old script budgeted 15 seconds for the agent run, which **never actually
fit**: the run took ~18s on production, so a real recording would have overrun
that beat before the narration finished. With functions in `sin1` the same run
takes about a second, so the beat is now 8 seconds and is narrated *through*
rather than waited out.

New total **2:30**, verified contiguous beat-to-beat with no gaps or overlaps.
The recovered seconds went where you asked: the evals honesty panel is now the
longest beat in the script at **32 seconds** (up from 25), with the measured
band numbers spoken aloud. I also added the region-latency story as an optional
closer, because "nothing in the code was wrong, which is why reading the code
would never have found it" is a better 20-second answer than the 404.

### Commits in this entry

```
docs: verify the quickstart from a clean clone, re-time the demo script
```
