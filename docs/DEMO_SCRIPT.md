# Demo script — 2 minutes 30 seconds

Assume the viewer has 90 seconds of patience, so the first 90 seconds must carry
the whole story: a real question goes in, a grounded draft comes out, a human
decides. Everything after that is evidence.

**Re-timed on 2026-12-10.** The earlier version of this script budgeted 15
seconds for the agent run, which never actually fit — the run took ~18s on
production, so a real recording would have overrun. Functions now execute in
`sin1`, next to the Neon database, and the same run takes about a second. The
recovered time is spent on the evals honesty panel, which is the part worth
dwelling on. New total **2:30**.

**Before recording:** the database should be in the clean demo state — 15
threads, 6 documents, 20 chunks, 8 eval cases, and **zero** eval runs. If it
isn't, `npm run db:seed`. Have the live URL open on the Inbox.

---

### 0:00–0:15 — What it is

> "This is a support desk agent for a small coffee business. Fifteen real
> customer messages are waiting. For each one it classifies the request,
> retrieves from the company's own policy documents, drafts a reply with
> citations, and then decides whether a human has to see it before it goes out.
> It's running with no API key — the provider is a rule-based mode, so
> everything you're about to see is the real pipeline."

*Do:* Inbox visible. Don't click yet.

### 0:15–0:23 — Run it

*Do:* Click **Run agent on 15 new**. It finishes in about a second — don't
pause for it, just keep talking through the result.

> "That's all fifteen, classified, retrieved, drafted and gated. Ten have a
> draft ready; five are held for a human — and the colour isn't decoration,
> it's a decision the system made and will justify."

### 0:23–0:50 — A draft, and the proof it isn't making things up

*Do:* Open a blue **Draft ready** thread — the "Where is my order?" one.

> "Here's the customer's message, and here's the draft — confidence, the
> provider that produced it, how long it took. But the part I care about is the
> citations."

*Do:* Click a citation to expand it.

> "That's the exact stored chunk text, fetched by id from Postgres on this
> request. Not a document name — the actual paragraph the answer came from. A
> draft that claims citations without letting you read them is indistinguishable
> from a hallucination, so this is the screen that proves it's grounded."

### 0:50–1:08 — The human decides

*Do:* Edit a word in the reply box; point at the label changing.

> "If I change anything, it tells me the reply will be attributed to me, not the
> agent — and that's decided on the server by comparing the text, not by the
> browser claiming it. The agent's original draft is never overwritten, so you
> can always see how far a person had to move the wording."

*Do:* Click **Send my edited reply**.

> "That wrote a real message row and marked the thread answered."

### 1:08–1:26 — Why anything is held back

*Do:* Back to the Inbox, open the amber **"I want a full refund"** thread.

> "This one was held for a human, and it says why: the customer is asking for
> money back, and refunds are a human decision. That rule is checked *before*
> any confidence threshold — because a perfectly worded, perfectly grounded
> refund reply is exactly the thing that must not send itself. Risky intent is
> policy here, not a confidence problem."

### 1:26–1:44 — A brand-new document, cited immediately

*Do:* Knowledge page → **Fill in an example** → **Chunk & store**.

> "I've just added a gift-card policy. It reports the chunk count the server
> actually inserted — two — and the document is listed with its stored chunks."

*Do:* New customer message → type *"Do your gift cards expire, and can I use one
on a subscription?"* → submit.

> "And the draft cites the document I added thirty seconds ago. Nothing was
> re-indexed or rebuilt."

### 1:44–1:58 — Metrics

*Do:* Metrics page. Expand **Show the SQL** on one card.

> "Every number here is one Postgres aggregate, and each card shows you the
> query that produced it — the same string that was executed, so what's on
> screen can't drift from what ran. Percentages carry their denominator, because
> a rate over seventeen threads isn't the same claim as over six hundred."

### 1:58–2:30 — The evals page, and what the score is worth

*Do:* Evals page. Note the empty state, then click **Run evals (8 cases)**.

> "Eight committed labeled cases, graded on classification, grounding and
> escalation. Eight out of eight — and before that number does any work on you,
> read the panel underneath it."

*Do:* Scroll to the amber panel. **End here, on this screen.**

> "I wrote the eight cases and the rule-based provider in the same sitting, so
> that score mostly measures internal consistency. Its honest value is as a
> regression gate: change retrieval or the rules, and one click tells you what
> broke.
>
> I wanted to know how weak the evidence was, so I wrote a sweep that re-applies
> the real gate at every threshold value from zero to one and reports which ones
> still score eight out of eight. The coverage floor is only pinned to a band
> 0.11 wide. The other two thresholds score identically for *any* value,
> including zero — so both could be switched off entirely and this test set
> wouldn't notice.
>
> That's measured, it's reproducible with one command, and it's printed next to
> the score rather than buried in a README — because anyone reading '8 out of 8'
> should read what it's worth in the same glance. Most of what I'd do next comes
> straight off this panel."

---

### If you have 20 seconds more

Pick **one**:

> "One honest bug: an unknown thread id shows the right 'no such thread' page
> but returns HTTP 200 instead of 404, because the route streams and the status
> line is committed before the database lookup finishes. I measured three fixes
> that didn't work. It's documented with the remedy I'd use."

> "That run took a second. It took eighteen until I checked `x-vercel-id` and
> found the functions were executing in Washington DC against a database in
> Singapore — about 1.2 seconds per thread, crossing the Pacific. Pinning the
> region in `vercel.json` made it 18× faster. Nothing in the code was wrong,
> which is why reading the code would never have found it."

### Don't demo

- The Metrics page **before** running the agent, unless you specifically want to
  show that empty states say "no data yet" instead of zeros. It's the right
  behaviour but it costs 15 seconds.
- A regression in the eval history — it needs a code change to produce, and it
  is already verified in the session log.
