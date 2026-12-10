# Support Desk Agent

An AI agent that triages a small business's customer inbox. It classifies each
incoming message, retrieves the relevant passages from the business's own
knowledge base, drafts a reply that cites the passages it used, and **refuses to
draft** when it is not confident or when the request is risky — handing those to
a human instead.

Built for the Emergent 2027 Software Engineer internship assignment.

- **Live URL:** _(added in Phase 0 once the first Vercel deploy is green)_
- **AI build log:** [`docs/AI_SESSION_LOG.md`](docs/AI_SESSION_LOG.md) — the
  full, append-only record of every prompt and decision in this build.

---

## Why this app

Three things make it more than a chat wrapper:

1. **It is agentic.** A pipeline with real steps — classify, retrieve, draft,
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
  knowledge/           KB documents and chunks          (Phase 4)
  metrics/             SQL aggregates over threads      (Phase 5)
  evals/               labeled test set + scoreboard    (Phase 6)
components/            presentational React components
db/
  schema.ts            Drizzle schema: 6 Postgres enums, 8 tables
  index.ts             getDb() — Neon HTTP client, throws a readable error
drizzle/               checked-in SQL migrations + snapshots
lib/
  chunk.ts             deterministic KB chunker (shared by seed and upload)
  types.ts             TS unions derived from the Postgres enums
  llm.ts               the single LLM adapter                (Phase 1)
  agent/               classify → retrieve → draft → gate    (Phase 2)
scripts/
  migrate.ts           apply checked-in migrations
  seed.ts              load the demo data
seed/                  the demo data itself, as plain data files
docs/AI_SESSION_LOG.md append-only build log (graded deliverable)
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

You need Node 20+ and a free Neon project.

```powershell
npm install
Copy-Item .env.example .env.local   # then paste your Neon DATABASE_URL into it
npm run db:migrate
npm run db:seed
npm run dev
```

Then open <http://localhost:3000>. `LLM_PROVIDER=MOCK` is the default, so no API
key is needed for anything, including the evals.

### Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Regenerate a migration from `db/schema.ts` |
| `npm run db:migrate` | Apply checked-in migrations to `DATABASE_URL` |
| `npm run db:seed` | Load the Brewhaus demo data (safe to re-run) |

## Build status

| Phase | What | Status |
| --- | --- | --- |
| 0 | Scaffold, data model, seed, app shell, first deploy | ✅ done |
| 1 | `lib/llm.ts` adapter + deterministic MOCK provider | ⬜ next |
| 2 | Agent pipeline: classify → retrieve → draft → confidence gate | ⬜ |
| 3 | Human review: approve / edit / reject + new-message form | ⬜ |
| 4 | Knowledge page: paste KB text, chunk and store | ⬜ |
| 5 | Metrics page: real SQL aggregates | ⬜ |
| 6 | Evals page: run the labeled set, scoreboard over time | ⬜ |
| 7 | README polish, demo video | ⬜ |

Phases are tracked honestly: a row is only ✅ when the feature works end to end
on the live URL. Routes for unbuilt phases exist so the nav is navigable, and
each says plainly that it is not built — there are no placeholder buttons and no
mock data anywhere in this app.
