/**
 * Everything the evals page reads. Three queries: the run history, the latest
 * run's per-case results, and the committed case list.
 */
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { evalCases, evalRuns, evalResults } from "@/db/schema";

export type EvalRunRow = typeof evalRuns.$inferSelect;
export type EvalCaseRow = typeof evalCases.$inferSelect;
export type EvalResultRow = typeof evalResults.$inferSelect;

export type CaseWithResult = {
  evalCase: EvalCaseRow;
  /** Null when the latest run did not record this case (a case added since). */
  result: EvalResultRow | null;
};

export type EvalsPageData = {
  /** Newest first. Empty when nothing has been run. */
  history: EvalRunRow[];
  /** Null when nothing has been run. */
  latestRun: EvalRunRow | null;
  /** The committed set, with the latest run's result joined on. */
  cases: CaseWithResult[];
};

/** How many runs the history chart shows. */
const HISTORY_LIMIT = 20;

export async function loadEvalsPage(): Promise<EvalsPageData> {
  const db = getDb();

  const history = await db
    .select()
    .from(evalRuns)
    .orderBy(desc(evalRuns.createdAt))
    .limit(HISTORY_LIMIT);

  const cases = await db.select().from(evalCases).orderBy(evalCases.slug);
  const latestRun = history[0] ?? null;

  if (latestRun === null) {
    return {
      history,
      latestRun: null,
      cases: cases.map((evalCase) => ({ evalCase, result: null })),
    };
  }

  const results = await db
    .select()
    .from(evalResults)
    .where(eq(evalResults.runId, latestRun.id));

  const byCaseId = new Map(results.map((row) => [row.caseId, row]));

  return {
    history,
    latestRun,
    cases: cases.map((evalCase) => ({
      evalCase,
      result: byCaseId.get(evalCase.id) ?? null,
    })),
  };
}
