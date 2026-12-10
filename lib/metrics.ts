/**
 * The metrics page's numbers, as SQL.
 *
 * Two rules this module exists to keep:
 *
 * 1. **Every number traces to a query you can point at.** Each query is a
 *    string constant below, executed with `sql.raw` and ALSO rendered on the
 *    page inside a details block. One source of truth, so the SQL shown can
 *    never drift from the SQL run. `sql.raw` is safe here because these are
 *    static literals with no interpolation — there is no user input anywhere
 *    near them.
 * 2. **Nothing is computed in React.** No `.filter().length` over rows fetched
 *    for another purpose, no percentages assembled in a component. Postgres
 *    does the aggregation; the page formats it.
 *
 * Zero and unknown are different claims, so every result carries its own
 * denominator and the page says "no data yet" rather than printing 0%.
 */
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import type { Category } from "@/lib/config";

/* ------------------------------------------------------------------ queries */

/**
 * Note the `distinct on (thread_id) ... order by created_at desc` in the
 * automation query: re-running the agent inserts a NEW draft rather than
 * replacing the old one, so counting every draft row would let one re-run
 * change the automation rate. Only the latest draft per thread counts.
 */
export const QUERIES = {
  totals: `
select
  count(*)::int                                   as total_threads,
  count(*) filter (where status <> 'new')::int     as processed_threads,
  count(*) filter (where status = 'answered')::int as answered_threads
from threads`.trim(),

  volumeByCategory: `
select
  category,
  count(*)::int as n
from threads
where category is not null
group by category
order by n desc, category`.trim(),

  automation: `
with latest_draft as (
  select distinct on (thread_id)
    thread_id,
    needs_human
  from drafts
  order by thread_id, created_at desc
)
select
  count(*)::int                                  as drafted_threads,
  count(*) filter (where not needs_human)::int    as auto_draftable,
  count(*) filter (where needs_human)::int        as escalated
from latest_draft`.trim(),

  medianHandleTime: `
select
  count(*)::int as answered_threads,
  percentile_cont(0.5) within group (
    order by extract(epoch from (answered_at - created_at))
  )::float as median_seconds
from threads
where answered_at is not null`.trim(),
} as const;

/* ------------------------------------------------------------------- shapes */

export type Totals = {
  totalThreads: number;
  processedThreads: number;
  answeredThreads: number;
};

export type CategoryVolume = { category: Category; n: number };

export type Automation = {
  draftedThreads: number;
  autoDraftable: number;
  escalated: number;
};

export type HandleTime = {
  answeredThreads: number;
  /** Null when nothing has been answered — not 0. */
  medianSeconds: number | null;
};

export type MetricsSnapshot = {
  totals: Totals;
  volumeByCategory: CategoryVolume[];
  automation: Automation;
  handleTime: HandleTime;
};

/* ------------------------------------------------------------------- loader */

export async function loadMetrics(): Promise<MetricsSnapshot> {
  const db = getDb();

  // Four separate round trips rather than one giant query: each number stays
  // traceable to one readable statement, which is the whole point here.
  const totalsRows = await db.execute(sql.raw(QUERIES.totals));
  const volumeRows = await db.execute(sql.raw(QUERIES.volumeByCategory));
  const automationRows = await db.execute(sql.raw(QUERIES.automation));
  const handleRows = await db.execute(sql.raw(QUERIES.medianHandleTime));

  const totalsRow = (totalsRows.rows[0] ?? {}) as Record<string, number>;
  const automationRow = (automationRows.rows[0] ?? {}) as Record<string, number>;
  const handleRow = (handleRows.rows[0] ?? {}) as Record<string, number | null>;

  return {
    totals: {
      totalThreads: Number(totalsRow.total_threads ?? 0),
      processedThreads: Number(totalsRow.processed_threads ?? 0),
      answeredThreads: Number(totalsRow.answered_threads ?? 0),
    },
    volumeByCategory: volumeRows.rows.map((row) => {
      const typed = row as Record<string, unknown>;
      return { category: typed.category as Category, n: Number(typed.n) };
    }),
    automation: {
      draftedThreads: Number(automationRow.drafted_threads ?? 0),
      autoDraftable: Number(automationRow.auto_draftable ?? 0),
      escalated: Number(automationRow.escalated ?? 0),
    },
    handleTime: {
      answeredThreads: Number(handleRow.answered_threads ?? 0),
      // percentile_cont returns NULL over an empty set. Preserved as null so
      // the page can say "no data yet" instead of claiming a median of zero.
      medianSeconds:
        handleRow.median_seconds === null || handleRow.median_seconds === undefined
          ? null
          : Number(handleRow.median_seconds),
    },
  };
}

/** "4h 12m" / "38m" / "45s" from a second count. */
export function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}
