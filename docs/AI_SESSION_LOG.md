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
