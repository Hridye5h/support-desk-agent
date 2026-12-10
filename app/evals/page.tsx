import DbErrorNotice from "@/components/DbErrorNotice";
import RunEvalsButton from "@/components/RunEvalsButton";
import { GATE_THRESHOLDS } from "@/lib/config";
import { absoluteTime } from "@/lib/format";
import { loadEvalsPage } from "@/lib/evals/load";
import type { CaseWithResult, EvalRunRow } from "@/lib/evals/load";

// Reads the database on every request, so it must not be prerendered at build.
export const dynamic = "force-dynamic";

/* -------------------------------------------------------------- scoreboard */

function AxisScore({
  label,
  passed,
  total,
  explanation,
}: {
  label: string;
  passed: number;
  total: number;
  explanation: string;
}) {
  const perfect = passed === total;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p
        className={`mt-1 text-2xl font-semibold ${
          perfect ? "text-slate-900" : "text-amber-700"
        }`}
      >
        {passed}/{total}
      </p>
      <p className="mt-1 text-xs text-slate-500">{explanation}</p>
    </div>
  );
}

/** A per-axis change against the previous run. The point of run history. */
function Delta({ current, previous }: { current: number; previous: number }) {
  const change = current - previous;
  if (change === 0) {
    return <span className="text-slate-400">±0</span>;
  }
  if (change < 0) {
    return (
      <span className="font-medium text-red-700">
        {change} regression
      </span>
    );
  }
  return <span className="font-medium text-green-700">+{change}</span>;
}

function HistoryTable({ history }: { history: EvalRunRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-slate-200 text-slate-500">
          <tr>
            <th className="py-2 pr-3 font-medium">When</th>
            <th className="py-2 pr-3 font-medium">Provider</th>
            <th className="py-2 pr-3 font-medium">Classification</th>
            <th className="py-2 pr-3 font-medium">Grounding</th>
            <th className="py-2 pr-3 font-medium">Escalation</th>
            <th className="py-2 pr-3 font-medium">Took</th>
          </tr>
        </thead>
        <tbody>
          {history.map((run, index) => {
            // history is newest first, so the older run is the NEXT index.
            const older = history[index + 1];
            return (
              <tr key={run.id} className="border-b border-slate-100">
                <td className="py-2 pr-3 whitespace-nowrap text-slate-700">
                  {absoluteTime(run.createdAt)}
                  {index === 0 && (
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                      latest
                    </span>
                  )}
                </td>
                <td className="py-2 pr-3 text-slate-600">{run.provider}</td>
                <td className="py-2 pr-3 text-slate-700">
                  {run.classificationPassed}/{run.totalCases}{" "}
                  {older && (
                    <Delta
                      current={run.classificationPassed}
                      previous={older.classificationPassed}
                    />
                  )}
                </td>
                <td className="py-2 pr-3 text-slate-700">
                  {run.groundingPassed}/{run.totalCases}{" "}
                  {older && (
                    <Delta
                      current={run.groundingPassed}
                      previous={older.groundingPassed}
                    />
                  )}
                </td>
                <td className="py-2 pr-3 text-slate-700">
                  {run.escalationPassed}/{run.totalCases}{" "}
                  {older && (
                    <Delta
                      current={run.escalationPassed}
                      previous={older.escalationPassed}
                    />
                  )}
                </td>
                <td className="py-2 pr-3 text-slate-600">
                  {(run.durationMs / 1000).toFixed(1)}s
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------- case detail */

function Verdict({ pass }: { pass: boolean }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
        pass ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
      }`}
    >
      {pass ? "pass" : "fail"}
    </span>
  );
}

/**
 * One case. Everything needed to diagnose a failure without leaving the page:
 * the input, what was expected, what the agent actually produced, and the
 * grader's own sentence for each axis.
 */
function CaseRow({ item }: { item: CaseWithResult }) {
  const { evalCase, result } = item;

  if (result === null) {
    return (
      <details className="border-b border-slate-100 py-3">
        <summary className="cursor-pointer text-sm text-slate-700">
          <span className="font-medium">{evalCase.slug}</span>
          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
            not in the latest run
          </span>
        </summary>
        <p className="mt-2 text-xs text-slate-600">
          This case exists in <code>eval_cases</code> but the latest run has no
          result for it, so it was added after that run. Run the evals again to
          score it.
        </p>
      </details>
    );
  }

  // The grader writes one sentence per axis into detail, newline separated.
  const detailLines = (result.detail ?? "").split("\n").filter(Boolean);
  const allPassed =
    result.classificationPass && result.groundingPass && result.escalationPass;

  return (
    <details className="border-b border-slate-100 py-3">
      <summary className="cursor-pointer text-sm text-slate-700">
        <span
          className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-medium ${
            allPassed ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}
        >
          {allPassed ? "PASS" : "FAIL"}
        </span>
        <span className="font-medium">{evalCase.slug}</span>
        <span className="ml-2 text-xs text-slate-500">
          classification <Verdict pass={result.classificationPass} /> grounding{" "}
          <Verdict pass={result.groundingPass} /> escalation{" "}
          <Verdict pass={result.escalationPass} />
        </span>
      </summary>

      <div className="mt-3 space-y-3 text-xs">
        <div>
          <p className="font-medium text-slate-700">The input</p>
          <p className="mt-1 rounded bg-slate-50 p-2 text-slate-700">
            {evalCase.message}
          </p>
          {evalCase.notes && (
            <p className="mt-1 text-slate-500">
              Why this case exists: {evalCase.notes}
            </p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="font-medium text-slate-700">Expected</p>
            <ul className="mt-1 space-y-0.5 text-slate-600">
              <li>category: {evalCase.expectedCategory}</li>
              <li>urgency: {evalCase.expectedUrgency}</li>
              <li>
                held for a human: {evalCase.expectsNeedsHuman ? "yes" : "no"}
              </li>
              <li>
                must cite:{" "}
                {evalCase.mustCiteKeywords.length === 0
                  ? "(nothing required)"
                  : evalCase.mustCiteKeywords.map((k) => `"${k}"`).join(", ")}
              </li>
            </ul>
          </div>
          <div>
            <p className="font-medium text-slate-700">Actually produced</p>
            <ul className="mt-1 space-y-0.5 text-slate-600">
              <li>category: {result.predictedCategory ?? "—"}</li>
              <li>urgency: {result.predictedUrgency ?? "—"}</li>
              <li>
                held for a human:{" "}
                {result.predictedNeedsHuman === null
                  ? "—"
                  : result.predictedNeedsHuman
                    ? "yes"
                    : "no"}
              </li>
              <li>
                coverage{" "}
                {result.coverage === null ? "—" : result.coverage.toFixed(2)},
                confidence{" "}
                {result.confidence === null ? "—" : result.confidence.toFixed(2)}
              </li>
              <li>cited {result.citedChunkIds.length} chunk(s)</li>
            </ul>
          </div>
        </div>

        {result.missingKeywords.length > 0 && (
          <p className="rounded border border-red-200 bg-red-50 p-2 text-red-800">
            Missing from the cited text:{" "}
            {result.missingKeywords.map((k) => `"${k}"`).join(", ")}
          </p>
        )}

        <div>
          <p className="font-medium text-slate-700">
            Why the grader scored it this way
          </p>
          <ul className="mt-1 space-y-1 text-slate-600">
            {detailLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>

        {result.gateReason && (
          <div>
            <p className="font-medium text-slate-700">The gate&apos;s reason</p>
            <p className="mt-1 text-slate-600">{result.gateReason}</p>
          </div>
        )}

        {result.draftBody && (
          <details>
            <summary className="cursor-pointer text-slate-500 hover:text-slate-900">
              Show the reply the agent wrote
            </summary>
            <p className="mt-2 whitespace-pre-wrap rounded bg-slate-50 p-2 text-slate-700">
              {result.draftBody}
            </p>
          </details>
        )}

        {result.citedChunkIds.length > 0 && (
          <p className="text-slate-500">
            Cited chunk ids: {result.citedChunkIds.join(", ")}
          </p>
        )}
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------- page */

export default async function EvalsPage() {
  let data;
  try {
    data = await loadEvalsPage();
  } catch (error) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold text-slate-900">Evals</h1>
        <DbErrorNotice error={error} />
      </div>
    );
  }

  const { history, latestRun, cases } = data;
  const failingCases = cases.filter(
    (item) =>
      item.result !== null &&
      !(
        item.result.classificationPass &&
        item.result.groundingPass &&
        item.result.escalationPass
      ),
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Evals</h1>
        <p className="mt-1 text-sm text-slate-600">
          A labeled test set committed in the repo at{" "}
          <code className="text-xs">seed/eval-cases.ts</code>. Pressing the
          button runs every case through the same pipeline the inbox uses — not
          a copy of it — and stores one row per run and one per case, so a
          regression shows up as a drop in the history below.
        </p>
        <div className="mt-3">
          <RunEvalsButton caseCount={cases.length} />
        </div>
      </div>

      {/* --------------------------------------------------- the scoreboard */}
      {latestRun === null ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            Nothing has been run yet
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {cases.length === 0 ? (
              <>
                There are also no cases in the database. Run{" "}
                <code className="text-xs">npm run db:seed</code> to load the
                committed set.
              </>
            ) : (
              <>
                {cases.length} cases are loaded and waiting. There is no score
                to show until you press the button — this page will not display
                a number it has not measured.
              </>
            )}
          </p>
        </div>
      ) : (
        <div>
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Latest run
            </h2>
            <p className="text-xs text-slate-500">
              {absoluteTime(latestRun.createdAt)} · provider{" "}
              {latestRun.provider} · {(latestRun.durationMs / 1000).toFixed(1)}s
            </p>
          </div>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <AxisScore
              label="Classification"
              passed={latestRun.classificationPassed}
              total={latestRun.totalCases}
              explanation="Category and urgency both exactly right."
            />
            <AxisScore
              label="Grounding"
              passed={latestRun.groundingPassed}
              total={latestRun.totalCases}
              explanation="Every required fact appears in the chunks the draft cited."
            />
            <AxisScore
              label="Escalation"
              passed={latestRun.escalationPassed}
              total={latestRun.totalCases}
              explanation="The gate held back exactly the cases it should have."
            />
          </div>
          {failingCases > 0 && (
            <p className="mt-2 text-xs text-amber-800">
              {failingCases} case{failingCases === 1 ? "" : "s"} failed at least
              one axis. Each one is expanded below with what it produced and why
              it was scored that way.
            </p>
          )}
        </div>
      )}

      {/* ----------------------------------------------- the honesty panel */}
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-5">
        <h2 className="text-sm font-semibold text-amber-900">
          What this score is actually worth
        </h2>
        <p className="mt-1 text-xs text-amber-900">
          This sits next to the number on purpose. A green scoreboard with no
          statement of its limits is the easiest thing in this project to
          mistake for evidence.
        </p>
        <ul className="mt-3 space-y-2 text-xs text-amber-900">
          <li>
            <strong>
              I wrote the {cases.length} cases and the MOCK provider&apos;s rules
              in the same session.
            </strong>{" "}
            A perfect score therefore measures internal consistency, not
            capability. What it does measure honestly: regression. If a change to
            retrieval, the keyword rules or the thresholds breaks a case that
            used to pass, one click finds it.
          </li>
          <li>
            <strong>
              Two of the three gate thresholds are not validated by this set at
              all.
            </strong>{" "}
            Measured, not guessed — <code>npm run evals:sweep</code> re-applies
            the real gate at every value from 0.00 to 1.00 and reports which ones
            still score {cases.length}/{cases.length} on escalation:
            <ul className="mt-1 ml-4 list-disc space-y-0.5">
              <li>
                coverage floor: any value in{" "}
                <strong>[0.26, 0.37]</strong> scores identically. Configured{" "}
                {GATE_THRESHOLDS.minCoverage.toFixed(2)} — a defensible point in
                a band 0.11 wide, not a tuned number.
              </li>
              <li>
                classifier confidence: any value in{" "}
                <strong>[0.00, 0.70]</strong> scores identically. Configured{" "}
                {GATE_THRESHOLDS.minClassificationConfidence.toFixed(2)}. At 0.00
                the check never fires at all, so this set cannot tell whether the
                check is needed.
              </li>
              <li>
                draft confidence: any value in <strong>[0.00, 0.89]</strong>{" "}
                scores identically. Configured{" "}
                {GATE_THRESHOLDS.minDraftConfidence.toFixed(2)}. Same problem.
              </li>
            </ul>
          </li>
          <li>
            <strong>Zero run-to-run variance is an artefact, not a result.</strong>{" "}
            MOCK is deterministic, so repeated runs give byte-identical scores. A
            flat history here says nothing about stability under a real model —
            under <code>LLM_PROVIDER=ANTHROPIC</code> the same set would move.
          </li>
          <li>
            <strong>The grader is exact rules, not a model.</strong>{" "}
            Classification is string equality. Grounding is a substring match of
            required keywords against the combined, whitespace-normalised text of
            all cited chunks. So a reply that is correct but worded differently
            still fails, and a case passes if a cited chunk merely contains the
            keyword — even when the sentence built around it is poor. I chose
            this because a failure is then diagnosable by hand; the cost is in
            this paragraph.
          </li>
          <li>
            <strong>Nothing here measures whether a reply is any good.</strong>{" "}
            Tone, completeness and whether a customer would be satisfied are
            unmeasured. The only real quality signal in the app is how often a
            human edits a draft before sending it.
          </li>
          <li>
            <strong>Not covered at all:</strong> prompt injection and other
            adversarial inputs, multi-turn threads, non-English messages, and
            cases where the correct answer is that the knowledge base itself is
            wrong.
          </li>
        </ul>
      </div>

      {/* ----------------------------------------------------- run history */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Run history</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Newest first, from the <code>eval_runs</code> table. Each row compares
          itself with the run below it.
        </p>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            No runs recorded yet. The table appears after the first run.
          </p>
        ) : (
          <div className="mt-3">
            <HistoryTable history={history} />
            {history.length === 1 && (
              <p className="mt-2 text-xs text-slate-500">
                One run is not a trend. Run it again after changing something in{" "}
                <code>lib/config.ts</code> to see the comparison column work.
              </p>
            )}
          </div>
        )}
      </div>

      {/* --------------------------------------------------- the case list */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">
          The cases ({cases.length})
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Expand any case for the input, the expected labels, what the agent
          actually produced, and the grader&apos;s reasoning.
        </p>
        {cases.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            The <code>eval_cases</code> table is empty. Run{" "}
            <code className="text-xs">npm run db:seed</code> to load the
            committed set from <code>seed/eval-cases.ts</code>.
          </p>
        ) : (
          <div className="mt-2">
            {cases.map((item) => (
              <CaseRow key={item.evalCase.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
