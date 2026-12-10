import Link from "next/link";
import { CATEGORY_RULES, GATE_THRESHOLDS } from "@/lib/config";
import DbErrorNotice from "@/components/DbErrorNotice";
import { loadMetrics, formatSeconds, QUERIES } from "@/lib/metrics";

// Reads the database on every request, so it must not be prerendered at build.
export const dynamic = "force-dynamic";

/** The SQL behind a number, on the page, collapsed by default. */
function QuerySource({ query }: { query: string }) {
  return (
    <details className="mt-3 border-t border-slate-100 pt-2">
      <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-900">
        Show the SQL
      </summary>
      <pre className="mt-2 overflow-x-auto rounded bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">
        {query}
      </pre>
    </details>
  );
}

/**
 * Used wherever a number does not exist yet. Zero and unknown are different
 * claims: "0% escalated" says the agent held nothing back, which is a very
 * different statement from "the agent has not run".
 */
function NoDataYet({ because }: { because: string }) {
  return (
    <div className="mt-1">
      <p className="text-2xl font-semibold text-slate-400">No data yet</p>
      <p className="mt-1 text-xs text-slate-500">{because}</p>
    </div>
  );
}

function Card({
  title,
  description,
  children,
  query,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  query: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      <p className="mt-0.5 text-xs text-slate-500">{description}</p>
      {children}
      <QuerySource query={query} />
    </div>
  );
}

/** Percentage with its denominator always attached. */
function percent(part: number, whole: number): string {
  if (whole === 0) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

export default async function MetricsPage() {
  let metrics;
  try {
    metrics = await loadMetrics();
  } catch (error) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold text-slate-900">Metrics</h1>
        <DbErrorNotice error={error} />
      </div>
    );
  }

  const { totals, volumeByCategory, automation, handleTime } = metrics;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Metrics</h1>
        <p className="mt-1 text-sm text-slate-600">
          Every number on this page is the result of one SQL aggregate over the
          live tables, and each card will show you the exact query. Nothing is
          computed in React and nothing is hardcoded. Percentages carry their
          denominator, because a rate over {totals.processedThreads} threads is
          not the same claim as the same rate over 600.
        </p>
      </div>

      {totals.totalThreads === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            No data yet
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            The <code className="text-xs">threads</code> table is empty, so
            there is nothing to aggregate. Run{" "}
            <code className="text-xs">npm run db:seed</code>, or{" "}
            <Link href="/inbox/new" className="underline">
              send a message through the form
            </Link>
            . This page deliberately shows this instead of a grid of zeros —
            zero and unknown are different claims.
          </p>
        </div>
      ) : (
        <>
          {/* ------------------------------------------------ headline counts */}
          <Card
            title="Threads"
            description="The denominator for everything below."
            query={QUERIES.totals}
          >
            <dl className="mt-3 grid grid-cols-3 gap-4">
              <div>
                <dd className="text-2xl font-semibold text-slate-900">
                  {totals.totalThreads}
                </dd>
                <dt className="text-xs text-slate-500">in the inbox</dt>
              </div>
              <div>
                <dd className="text-2xl font-semibold text-slate-900">
                  {totals.processedThreads}
                </dd>
                <dt className="text-xs text-slate-500">
                  the agent has run on
                </dt>
              </div>
              <div>
                <dd className="text-2xl font-semibold text-slate-900">
                  {totals.answeredThreads}
                </dd>
                <dt className="text-xs text-slate-500">answered by a human</dt>
              </div>
            </dl>
          </Card>

          {/* ------------------------------------------------------ automation */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card
              title="Auto-draftable"
              description="Latest draft per thread where the gate did NOT hold it for a human."
              query={QUERIES.automation}
            >
              {automation.draftedThreads === 0 ? (
                <NoDataYet because="The agent has not produced a draft yet. Run it from the inbox." />
              ) : (
                <div className="mt-1">
                  <p className="text-3xl font-semibold text-slate-900">
                    {percent(automation.autoDraftable, automation.draftedThreads)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {automation.autoDraftable} of {automation.draftedThreads}{" "}
                    threads with a draft
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Over only {automation.draftedThreads} threads, one thread
                    moves this figure by{" "}
                    {Math.round(100 / automation.draftedThreads)} points. Read it
                    as a direction, not a service level.
                  </p>
                </div>
              )}
            </Card>

            <Card
              title="Escalated"
              description="Latest draft per thread that the gate held for a human."
              query={QUERIES.automation}
            >
              {automation.draftedThreads === 0 ? (
                <NoDataYet because="The agent has not produced a draft yet, so nothing has been held back." />
              ) : (
                <div className="mt-1">
                  <p className="text-3xl font-semibold text-slate-900">
                    {percent(automation.escalated, automation.draftedThreads)}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {automation.escalated} of {automation.draftedThreads} threads
                    with a draft
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    Held back when a risk rule fires, or when retrieval coverage
                    is under {Math.round(GATE_THRESHOLDS.minCoverage * 100)}%,
                    or either confidence is under{" "}
                    {Math.round(
                      GATE_THRESHOLDS.minClassificationConfidence * 100,
                    )}
                    % / {Math.round(GATE_THRESHOLDS.minDraftConfidence * 100)}%.
                    Thresholds live in{" "}
                    <code className="text-[11px]">lib/config.ts</code>.
                  </p>
                </div>
              )}
            </Card>
          </div>

          {/* ----------------------------------------------- handle time */}
          <Card
            title="Median handle time"
            description="Median of (answered_at − created_at) over answered threads, computed by Postgres with percentile_cont."
            query={QUERIES.medianHandleTime}
          >
            {handleTime.medianSeconds === null ? (
              <NoDataYet because="No thread has been answered yet. Approve a draft in the inbox and this starts counting." />
            ) : (
              <div className="mt-1">
                <p className="text-3xl font-semibold text-slate-900">
                  {formatSeconds(handleTime.medianSeconds)}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  over {handleTime.answeredThreads}{" "}
                  {handleTime.answeredThreads === 1 ? "thread" : "threads"}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Honest caveat: seeded threads carry backdated{" "}
                  <code className="text-[11px]">created_at</code> values, so for
                  those this measures the age of the seeded message, not how long
                  a person took. Only threads created through the form measure
                  real elapsed time.
                </p>
              </div>
            )}
          </Card>

          {/* -------------------------------------------------------- volume */}
          <Card
            title="Volume by category"
            description="Threads grouped by the category the classifier assigned."
            query={QUERIES.volumeByCategory}
          >
            {volumeByCategory.length === 0 ? (
              <NoDataYet because="No thread has been classified yet, so there is nothing to group by." />
            ) : (
              <ul className="mt-3 space-y-2">
                {volumeByCategory.map((row) => {
                  const share = row.n / totals.processedThreads;
                  return (
                    <li key={row.category} className="flex items-center gap-3">
                      <span className="w-28 shrink-0 text-xs text-slate-700">
                        {CATEGORY_RULES[row.category]?.label ?? row.category}
                      </span>
                      {/* Bar width is the real share; the number is next to it. */}
                      <span className="h-2 flex-1 overflow-hidden rounded bg-slate-100">
                        <span
                          className="block h-full rounded bg-slate-800"
                          style={{ width: `${share * 100}%` }}
                        />
                      </span>
                      <span className="w-24 shrink-0 text-right text-xs text-slate-600">
                        {row.n} of {totals.processedThreads}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
