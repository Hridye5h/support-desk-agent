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
