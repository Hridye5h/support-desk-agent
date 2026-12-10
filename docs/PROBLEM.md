# Support Desk Agent — the problem, the design, and the evidence

## The problem, and who has it

A small online business gets the same forty questions a week. Where is my order.
Can I return this. Why was I charged twice. The answers are already written down,
in a shipping policy, a returns policy, a warranty page. Someone still reads each
message, finds the paragraph and retypes it.

This is where an LLM looks obviously useful, and also where naive automation does
real damage. The same inbox that contains "how long is standard delivery"
contains "I want a full refund" and "I have instructed my attorney". A system
that answers everything with equal confidence will eventually commit the business
to a refund it never agreed to, or quote a policy that does not exist — a cost
not symmetric with saving four minutes on a shipping question.

So this is not an autoresponder. It is a drafting assistant with an explicit
refusal boundary: it answers what it can ground in the company's own documents
and hands everything else to a person, with a written reason. The intended user
is the one person at a ten-person company who owns the inbox.

## What the system does

The business pastes in its knowledge base, which is chunked and stored. For any
inbox message the agent runs four steps, in order:

1. **Retrieve.** BM25 keyword search over every stored chunk, scoring title and
   body together, returning the top three plus a *coverage* figure: the fraction
   of the question's meaningful terms that appear anywhere in the knowledge base.
2. **Classify.** Category, urgency, sentiment, and the classifier's confidence.
3. **Draft.** A reply composed only from the retrieved chunks, returning the ids
   it used and its confidence that they answer the question.
4. **Gate.** Decide whether a human must see this before it is sent.

A reviewer approves as written, edits and approves, or rejects with a reason.
Approving writes a real message row and marks the thread answered; rejecting
writes none, because nothing was sent.

Every citation expands to the exact stored chunk text, fetched by id on that
request: a draft claiming citations you cannot read is indistinguishable from a
hallucination that mentions a document name.

## Why a human stays in the loop

The gate is the safety argument, and it is four independent checks rather than
one score. A thread goes to a human if a **risk rule** matches the customer's
words (refunds, chargebacks, legal language); or retrieval **coverage** is below
0.30, meaning the question is probably not covered; or **classifier confidence**
is below 0.55; or **draft grounding confidence** is below 0.45.

I considered blending these into one weighted score. That is worse for two
reasons. A high score on one signal masks a zero on another: a classifier 95%
sure this is a refund request, combined with retrieval that found nothing,
averages into a comfortable number hiding the only fact that matters. And a
blended score cannot say *why*. Each check emits a sentence a human reads — "the
customer is asking for money back; refunds are a human decision" — and that
sentence is the product. "Confidence 0.41" is not.

The risk rules are checked **first**, and read the customer's intent rather than
the model's certainty. A perfectly worded,
perfectly grounded, highly confident refund reply is exactly the thing that must
not be sent automatically. Treating risky intent as policy rather than as a
confidence problem is the decision I would defend hardest.

## How it is measured, and what that is worth

A committed set of eight labeled cases is graded on three axes: classification
(category and urgency exactly right), grounding (every required fact appears in
the cited chunks), and escalation (the gate held back exactly the right cases).
The score is 8/8 on all three.

Plainly: **that score is weak evidence of capability.** I wrote the rule-based
provider and the eight cases in the same sitting, so 8/8 largely measures
internal consistency; its honest value is as a regression gate. I wanted to know
how weak, so I wrote a sweep that re-applies the real gate at every threshold
value from 0.00 to 1.00 and reports which still score 8/8:

| Threshold | Configured | Scores 8/8 for any value in |
| --- | --- | --- |
| coverage floor | 0.30 | [0.26, 0.37] |
| classifier confidence | 0.55 | [0.00, 0.70] |
| draft confidence | 0.45 | [0.00, 0.89] |

Two of the three could be set to zero — switched off — and this set would not
notice. It validates the coverage floor loosely and the other two not at all.
Those numbers are printed on the evals page beside the score, because anyone
reading the number should read what it is worth in the same glance. Nothing here
measures whether a reply is *good*; the nearest signal is how often a human
edits before sending.

## Architecture and the real tradeoffs

Next.js App Router on Vercel, Neon Postgres with Drizzle and checked-in
migrations.

**Neon's HTTP driver rather than a pooled TCP connection.** Each query is one
HTTPS request, which suits serverless functions running as many short-lived
instances: no pool to exhaust, no pooler to operate. The cost is no interactive
transactions, so multi-step writes are not atomic. Each write path is therefore
ordered so a partial failure leaves recoverable state — creating a thread stores
the customer's message *before* running the agent, so a model failure leaves it
in the inbox instead of losing it. The driver choice is sound, but it makes
function/database co-location a correctness-adjacent concern rather than a tuning
detail: per-query latency multiplies across the pipeline, so functions deployed
in the wrong region turned a one-second operation into an eighteen-second one.

**The label vocabulary lives in Postgres enums.** The database rejects a
category the model invents, so metrics can never be skewed by a hallucinated
label. The cost: adding a category is a migration.

**The zero-key provider is a rule-based classifier, not a lookup table.** The app
and its evals run with no API keys, which is what makes the live URL honest. I
could have hardcoded answers for the demo questions and scored 8/8 instantly,
and proved nothing, because retrieval and the gate would never have run. Instead
it is keyword rules plus extractive composition, so an unanticipated question
gets a real answer through the real pipeline.

**No server-side refusal fallbacks.** The SDK can silently retry when a model
declines. Here, "the model declined" is precisely the signal a human should see,
so refusals and bad output escalate with a reason instead of being retried away.

## Known limits

Retrieval matches words, not meaning: "my grinder is knackered" retrieves
nothing where "broken" would. It escalates rather than inventing an answer,
which is the acceptable failure but still a limit. An unknown thread id renders the
correct "No such thread" page but returns **HTTP 200 instead of 404**: the route
streams, so the status line is committed before the lookup finishes. Three
attempted fixes were measured and none worked; the remedy would be a middleware
existence check running before the streamed render begins. The knowledge base is loaded into
memory on every run, the agent runs synchronously inside one request, and there
is no authentication and no tests beyond the eval runner. The full list is in
docs/ARCHITECTURE.md.

## What I would build next

The middleware fix for the 404; hybrid retrieval (keyword plus embeddings) so
paraphrases stop escalating; unit tests for the tokeniser and chunker; a far
larger eval set including adversarial, prompt-injection and non-English cases;
an edit-distance quality signal from what reviewers change; and a queue so the
agent runs on arrival rather than on a button press.
