# Support Desk Agent

An AI agent that triages a small business's customer inbox. It classifies each
incoming message, retrieves the relevant passages from the business's own
knowledge base, drafts a reply that cites the passages it used, and **refuses to
draft** when it is not confident or when the request is risky — handing those to
a human instead.

Built for the Emergent 2027 Software Engineer internship assignment.

- **Live URL:** <https://support-desk-agent-hridyesh-s-projects.vercel.app>
- **The problem and the design:** [`docs/PROBLEM.md`](docs/PROBLEM.md) — what
  this is for, the pipeline, why a human stays in the loop, the tradeoffs, and
  what the evals do and do not establish.
- **Architecture:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — a request
  walkthrough naming every function in order, a "where to change what" table, and
  an honest list of what this does **not** do.
- **AI build log:** [`docs/AI_SESSION_LOG.md`](docs/AI_SESSION_LOG.md) — the
  full, append-only record of every prompt and decision in this build.
- **Top three achievements:** [`docs/ACHIEVEMENTS.md`](docs/ACHIEVEMENTS.md) —
  three things, with line-level links.
- **Demo script:** [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) — a timestamped
  2m40s walkthrough.

---

## Why this app

Three things make it more than a chat wrapper:

1. **It is agentic.** A pipeline with real steps — retrieve, classify, draft,
   gate — not one prompt.
2. **It has a safety story.** A confidence gate escalates refunds, legal threats
   and anything the knowledge base does not cover to a human, who approves,
   edits or rejects every draft before it is stored.
3. **It is measured, not vibes.** A labeled test set is committed in the repo
   and an evals page scores classification accuracy and grounding (did the
   cited chunk actually contain the answer) over time.

## The demo business

All seeded data belongs to **Brewhaus Coffee Co.**, a fictional 9-person coffee
roaster. Its knowledge base has deliberate *gaps* (no wholesale pricing, no legal
policy) so the escalation path has something real to catch.

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router) + TypeScript | Server components read Postgres directly; one deploy target. |
| Styling | Tailwind v4 | Config lives in CSS, so there is no `tailwind.config.js` to explain. |
| Database | Neon Postgres (free tier) | Serverless Postgres with an HTTP driver, which suits Vercel functions. |
| ORM | Drizzle + checked-in migrations | SQL you can read; the schema that runs in prod is the schema in the repo. |
| LLM | One adapter, `lib/llm.ts`, with a deterministic `MOCK` provider | The whole app and all evals run with **zero API keys**. |
| Auth | None, by design | A demo-mode banner instead. Nothing is gated behind sign-in. |

## Architecture

```
app/                   Next.js App Router pages (server components by default)
  inbox/               the inbox list — reads real rows from Postgres
  inbox/[id]/          thread detail: history, draft, inspectable citations
  inbox/new/           the new customer message form
  knowledge/           KB documents and chunks, paste-and-chunk form
  metrics/             SQL aggregates over threads
  evals/               labeled test set, scoreboard, honesty panel
  api/                 route handlers for every write (run, approve, reject,
                       create thread, add KB doc, run evals)
components/            presentational React components
db/
  schema.ts            Drizzle schema: 6 Postgres enums, 8 tables
  index.ts             getDb() — Neon HTTP client, throws a readable error
drizzle/               checked-in SQL migrations + snapshots
lib/
  config.ts            EVERY tunable knob: taxonomy, keyword rules, gate
                       thresholds, risk rules, retrieval params, chunk size
  chunk.ts             deterministic KB chunker (shared by seed and the UI)
  metrics.ts           the metrics page's SQL, as named query constants
  evals/grade.ts       the grader, shared by the page and the CLI
  evals/run.ts         runs the committed set and stores eval_runs/eval_results
  evals/load.ts        the evals page's three queries
  review.ts            approve / reject — the only path to a sent reply
  inbox.ts             create a thread from the new-message form
  kb.ts                chunk and store a pasted KB document
  llm.ts               the single LLM adapter: interface, zod schemas, getLlm()
  providers/mock.ts    deterministic rule-based provider (the default)
  providers/anthropic.ts  real Claude via the official SDK + structured outputs
  agent/retrieve.ts    BM25 over kb_chunks, pure function
  agent/gate.ts        the confidence gate and its thresholds
  agent/pipeline.ts    retrieve → classify → draft → gate (no database)
  agent/run.ts         the database side: load, run, write the draft
  agent/prompts.ts     every prompt sent to a real model, in one file
scripts/
  migrate.ts           apply checked-in migrations
  seed.ts              load the demo data
  eval-local.ts        run the eval set with no database and no API key
  threshold-sweep.ts   measure how tightly the eval set pins each threshold
seed/                  the demo data itself, as plain data files
docs/
  PROBLEM.md           the problem, the design, the tradeoffs, the limits
  ARCHITECTURE.md      request walkthrough + where-to-change-what table
  AI_SESSION_LOG.md    append-only build log (graded deliverable)
  ACHIEVEMENTS.md      top three, with line-level links
  DEMO_SCRIPT.md       timestamped walkthrough
```

### Data model

Eight tables in four groups:

- **Knowledge base** — `kb_documents` (what the business pasted in) and
  `kb_chunks` (the retrievable units it was split into).
- **Inbox** — `threads` (one customer conversation, with its classification and
  lifecycle status) and `messages` (each turn: `customer`, `agent` or `human`).
- **Agent output** — `drafts`: the proposed reply, its `confidence`, its
  `citations` (an array of `kb_chunks.id`), the `needs_human` flag and the
  plain-English reason the gate tripped, plus what the human finally approved.
- **Measurement** — `eval_cases` (the labeled set), `eval_runs` (one row per
  press of "Run evals", with aggregate scores) and `eval_results` (one row per
  case per run, so the scoreboard can show *which* case failed and why).

The classification vocabulary (`category`, `urgency`, `sentiment`) lives in
Postgres enums rather than text columns, so the database rejects a label the
model invents — which means the metrics page can never be skewed by a
hallucinated category.

## Running it locally

You need **Node 20.9+** (Next 16's own requirement; verified on 24.16.0) and a
free Neon project.

```powershell
npm install
Copy-Item .env.example .env.local   # then paste your Neon DATABASE_URL into it
npm run db:migrate
npm run db:seed
npm run dev
```

If you set the database up before migration `0002`, re-run `npm run db:migrate`.
`0001` adds `drafts.resolution_note` (the reject flow writes to it) and `0002`
adds the five `eval_results` columns that make a failing eval case diagnosable
from the page.

Then open <http://localhost:3000>. `LLM_PROVIDER=MOCK` is the default, so no API
key is needed for anything, including the evals.

To run the production build instead:

```powershell
npm run build
npm start
```

`npm run build` does **not** need `DATABASE_URL` — every database-reading page is
`force-dynamic`, so a missing connection string can never fail the deploy.

**This path is verified, not assumed.** On 2026-12-10 I cloned this repo from
GitHub into an empty directory and followed the five commands above exactly as
written, with nothing cached: `npm install` 14s, `npm run db:migrate`,
`npm run db:seed`, `npm run build` 17s, `npm start`. All six routes returned
200 and served the real seeded rows. It ran clean first time. (`npm install`
reports 4 moderate advisories from transitive dev dependencies; nothing is
pinned to work around them.)

### Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build on :3000 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Regenerate a migration from `db/schema.ts` |
| `npm run db:migrate` | Apply checked-in migrations to `DATABASE_URL` |
| `npm run db:seed` | Load the Brewhaus demo data (safe to re-run) |
| `npm run evals:local` | Run the committed eval set — no database, no API key |
| `npm run evals:sweep` | Measure how tightly that set actually pins each gate threshold |

## Build status

| Phase | What | Status |
| --- | --- | --- |
| 0 | Scaffold, data model, seed, app shell, first deploy | ✅ done |
| 1 | `lib/llm.ts` adapter + deterministic MOCK provider | ✅ done |
| 2 | Agent pipeline: classify → retrieve → draft → confidence gate | ✅ done |
| 3 | Human review: approve / edit / reject + new-message form | ✅ done |
| 4 | Knowledge page: paste KB text, chunk and store | ✅ done |
| 5 | Metrics page: real SQL aggregates | ✅ done |
| 6 | Evals page: run the labeled set, scoreboard over time | ✅ done |
| 7 | Problem description, achievements, demo script, README pass | ✅ done |

Phases are tracked honestly: a row is only ✅ when the feature works end to end
against a real database. Every flow in phases 3–6 was exercised against Postgres
and the resulting rows asserted, not just clicked through — see entry #4 of the
build log, including the one bug that found and the two assertions that turned
out to be my own mistakes. There is no placeholder UI and no mock data anywhere
in this app. Still outstanding: the demo video, and the 404 status-code bug
below.

## How the agent works

Four steps, in `lib/agent/pipeline.ts`, in this order:

1. **Retrieve** — BM25 keyword ranking over `kb_chunks` (`lib/agent/retrieve.ts`),
   scoring each chunk's document title alongside its body. Returns the top 3 plus
   a **coverage** score: the share of the question's content words that appear in
   the chunks it actually returns — not in the whole knowledge base, because a
   term only found in a chunk the agent never sees did not help it. Not
   embeddings — no API key, fully deterministic, ~30
   lines. This runs first, and without the model, so a reviewer still gets the
   relevant excerpts even when the provider fails.
2. **Classify** — category, urgency, sentiment, and the provider's own confidence
   in those labels. The category is a Postgres enum, so an invented label is
   rejected by the database.
3. **Draft** — a short reply grounded *only* in the retrieved excerpts, citing the
   `kb_chunks.id` of everything it used.
4. **Gate** — four independent reasons to hand the thread to a human, each
   producing a sentence the reviewer reads:

   | Reason | Trigger |
   | --- | --- |
   | Risky intent | Refund / money-back / chargeback language, or legal language. **Policy, not capability** — a draft about the company's money is a human decision regardless of confidence. |
   | Not in the knowledge base | `coverage < 0.30` |
   | Unsure of the request | classifier confidence `< 0.55` |
   | Draft not grounded | draft confidence `< 0.45` |

   The thresholds and the risk rules live in `lib/config.ts` (`GATE_THRESHOLDS`,
   `RISK_RULES`); `lib/agent/gate.ts` is only the logic that applies them.

A provider that refuses, times out or returns unparseable output does **not** 500:
the pipeline catches it and escalates the thread with the error as the reason. An
agent that cannot answer is exactly the case a human should see.

### The LLM adapter

`lib/llm.ts` is the only module the app imports to reach a model. A provider
implements two methods — `classify` and `draft` — and every return value is parsed
through a zod schema before it leaves the module.

| Provider | Needs a key | Deterministic | What it is |
| --- | --- | --- | --- |
| `MOCK` (default) | no | yes | A keyword classifier plus an extractive composer. **Not a language model**, and the file header says so. It is not a canned lookup table either — it processes arbitrary input, so a brand-new message typed in a live demo still works. |
| `ANTHROPIC` | `ANTHROPIC_API_KEY` | no | Claude via the official SDK, using structured outputs. Defaults to `claude-opus-5-5`; override with `ANTHROPIC_MODEL`. |

### Measured eval scores

```
$ npm run evals:local
provider MOCK  |  classification 8/8  grounding 8/8  escalation 8/8
```

Two caveats I would rather state than have you find:

- I wrote both the MOCK rules and the eval set in the same session, so 8/8 measures
  internal consistency more than capability. Its real value is as a **regression
  gate**. The score that would mean something is the same set run against
  `LLM_PROVIDER=ANTHROPIC`.
- The set barely constrains the thresholds at all, and I measured exactly how
  little with `npm run evals:sweep`, which re-applies the real gate at every
  value from 0.00 to 1.00:

  | Threshold | Configured | Scores 8/8 for any value in |
  | --- | --- | --- |
  | `minCoverage` | 0.30 | [0.26, 0.37] |
  | `minClassificationConfidence` | 0.55 | [0.00, 0.70] |
  | `minDraftConfidence` | 0.45 | [0.00, 0.89] |

  Two of the three could be set to zero — disabling them — and this set would
  still score 8/8. These numbers are printed on the evals page next to the score.

**Known bug, diagnosed and deferred:** an unknown thread id (e.g. `/inbox/nope`)
renders the correct "No such thread" page but returns **HTTP 200 instead of
404**, because the route streams and the status line is committed before the
database lookup finishes. Three attempted fixes were measured and none worked;
the remedy is a middleware existence check. Details in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
