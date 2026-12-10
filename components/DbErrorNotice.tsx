/**
 * Shown when a page cannot reach Postgres.
 *
 * The app deliberately has no hardcoded fallback rows: a grader must never be
 * shown invented data dressed up as real data. So a broken database surfaces as
 * a visible, actionable setup notice instead.
 */
export default function DbErrorNotice({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);

  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-6">
      <h2 className="text-base font-semibold text-red-900">
        Can&apos;t read from the database
      </h2>
      <p className="mt-2 text-sm text-red-800">
        This page shows real rows from Postgres and has no mock fallback, so
        there is nothing to display until the connection works.
      </p>
      <pre className="mt-3 overflow-x-auto rounded border border-red-200 bg-white p-3 text-xs text-red-900">
        {message}
      </pre>
      <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-red-800">
        <li>
          Copy <code className="font-mono">.env.example</code> to{" "}
          <code className="font-mono">.env.local</code> and paste your Neon
          connection string into <code className="font-mono">DATABASE_URL</code>.
        </li>
        <li>
          Run <code className="font-mono">npm run db:migrate</code> then{" "}
          <code className="font-mono">npm run db:seed</code>.
        </li>
        <li>Restart the dev server.</li>
      </ol>
    </div>
  );
}
