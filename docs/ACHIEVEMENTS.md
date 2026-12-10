# Top three achievements

Three things I would point at in a code review, with links to the exact lines.
Each says what it demonstrates about how I work, not only what it does.

---

## 1. I audited my own evidence, and published the result next to the number

**The code:** [`scripts/threshold-sweep.ts`](../scripts/threshold-sweep.ts) ·
[the candidate values, L42](../scripts/threshold-sweep.ts#L42) ·
[the widest-passing-band search, L47](../scripts/threshold-sweep.ts#L47) ·
[the per-threshold loop, L85](../scripts/threshold-sweep.ts#L85) ·
[the override passed into the real gate, L94](../scripts/threshold-sweep.ts#L94)
**The output, on the page:**
[`app/evals/page.tsx` L392 — the honesty panel](../app/evals/page.tsx#L392) ·
[L415 — "two of the three thresholds are not validated by this set at all"](../app/evals/page.tsx#L415)
**The hook it needed:**
[`lib/agent/gate.ts` L36 — `applyGate` takes optional threshold overrides](../lib/agent/gate.ts#L36)

The eval set scores 8/8 on all three axes. The easy move is to put that number
on a page and stop. Instead I asked what the number actually constrains, and
wrote a script to find out: it re-applies the **real** gate — not a copy of its
logic — at every threshold value from 0.00 to 1.00 and reports the widest band
that still scores 8/8. The answer was uncomfortable and specific. The coverage
floor is pinned only to [0.26, 0.37]; the two confidence thresholds score
identically for **any** value in [0.00, 0.70] and [0.00, 0.89], which means both
could be switched off entirely and this eval set would not notice. So the score
validates one threshold loosely and two of them not at all.

That paragraph is now printed on the evals page, beside the score, with the
numbers. Not in the README where nobody would find it — on the page, where
anybody reading "8/8" reads what it is worth in the same glance.

**What it demonstrates:** I treat my own measurements as claims that need
testing. The instinct that produced this was not "how do I present this well"
but "what would make this number wrong", and the honest answer went in the most
visible place rather than the least. It is also reproducible by anyone in one
command — `npm run evals:sweep` — so the caveat is auditable, not just
confessed.

---

## 2. The gate treats risky intent as policy, independent of confidence

**The code:** [`lib/agent/gate.ts`](../lib/agent/gate.ts) ·
[L52 — risk rules checked first, before any threshold](../lib/agent/gate.ts#L52) ·
[L58 — the coverage floor](../lib/agent/gate.ts#L58) ·
[L67 — classifier confidence](../lib/agent/gate.ts#L67) ·
[L76 — draft grounding confidence](../lib/agent/gate.ts#L76)
**The rules as data:**
[`lib/config.ts` L211 — `RISK_RULES`](../lib/config.ts#L211) ·
[L213 — the money-out rule](../lib/config.ts#L213) ·
[L188 — `GATE_THRESHOLDS`](../lib/config.ts#L188)

Four independent checks decide whether a human must see a draft, and the order
matters: the risk rules run **first**, before any confidence threshold is
consulted. A refund request that the agent understood perfectly, retrieved
perfectly, and drafted a well-worded reply for is exactly the case that must not
be sent automatically. Confidence is not the relevant question there — authority
is. Encoding that as policy rather than as a score is the design decision I
would defend hardest in an interview.

The alternative I rejected was blending the signals into one weighted
confidence number. Two reasons. A high score on one signal hides a zero on
another: a classifier 95% certain this is a refund request, combined with
retrieval that found nothing, averages into a comfortable-looking number that
conceals the only fact that matters. And a single score cannot tell a reviewer
*why* — each check here emits a sentence a human reads, and that sentence
("the customer is asking for money back; refunds are a human decision") is the
actual product. A reviewer can act on it; they cannot act on `0.41`.

**What it demonstrates:** I think about failure modes asymmetrically. Saving
four minutes on a shipping answer and wrongly promising a refund are not errors
of the same size, so they do not get the same mechanism. It also shows where I
put the seam between logic and data — the rules and thresholds are config, the
file is only the logic that applies them, which is why adding a chargeback rule
is a one-line change in one file.

---

## 3. A verification harness that asserted database rows, and the bug it caught

**The record:**
[`docs/AI_SESSION_LOG.md` L536 — what the verification found](AI_SESSION_LOG.md#L536) ·
[L571 — "the one failure was real, and it was the 404"](AI_SESSION_LOG.md#L571)
**The diagnosis, in the code:**
[`app/inbox/[id]/page.tsx` L90 — what I tried and what it did not fix](../app/inbox/%5Bid%5D/page.tsx#L90)
**The limit, documented:**
[`docs/ARCHITECTURE.md` L115](ARCHITECTURE.md#L115)
**The commit:** `73b2c44`

When I got database access, I did not click through the UI and declare it
working. I wrote a harness that drove every write flow over HTTP against a
production build and then asserted the resulting **rows** — that approving as
written stores a message with `role=agent` while editing first stores
`role=human`; that `drafts.body` is never overwritten so the agent's original
text survives; that rejecting writes **no** message row at all, because nothing
was sent; that the chunk count the ingest API reports equals the number of rows
actually in `kb_chunks`. HTML can look right while the data underneath is wrong,
and the data is what a reviewer and the metrics page both depend on.

34 of 35 checks passed. The one failure mattered: an unknown thread id returns
HTTP **200** instead of 404. I had flagged that in an earlier session and then
talked myself out of it, because without a database the page correctly rendered
a database-error notice and I read that as explaining the status code. It did
not. With a database it reproduces every time. I then diagnosed it properly
rather than guessing: the route streams — the response carries
`Transfer-Encoding: chunked` — so the 200 status line is already on the wire
before the lookup can finish, which I confirmed by comparing it with a genuinely
unmatched URL that returns a real 404 with a `Content-Length`. I measured three
candidate fixes with `curl -D` and all three still returned 200. It is **not
fixed**; it is documented as a known limit with the remedy I would use.

Two of the harness's own failures turned out to be my bugs, not the app's:
React emits `<!-- -->` between adjacent text nodes, so `8/8` arrives in the HTML
as `8<!-- -->/<!-- -->8`. I checked which side was wrong before changing
anything, and fixed the assertions.

**What it demonstrates:** I verify at the layer where being wrong would hurt,
and I am willing to find that my earlier reasoning was the problem. The useful
part is not that the harness passed — it is that it failed on something I had
previously dismissed, and that the dismissal is written down in the log rather
than quietly corrected.
